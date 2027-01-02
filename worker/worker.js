// Cloudflare Worker pre Pocket Arcade. D1 binding: DB.
// Tajné premenné (Settings → Variables and Secrets): TURNSTILE_SECRET, ADMIN_KEY, voliteľne IP_SALT.
// Ochrana proti botom: tabuľka actions_log (ip_hash, game_id, action_type, created_at) a index:
// CREATE UNIQUE INDEX IF NOT EXISTS actions_log_once ON actions_log (ip_hash, game_id, action_type);
// Očakávaná tabuľka (ak ešte neexistuje, spusti v D1 konzole):
// CREATE TABLE IF NOT EXISTS games (
//   id INTEGER PRIMARY KEY AUTOINCREMENT,
//   title TEXT NOT NULL,
//   description TEXT NOT NULL,
//   category TEXT NOT NULL,
//   author TEXT NOT NULL,
//   html_code TEXT NOT NULL,
//   thumbnail TEXT,
//   size_bytes INTEGER NOT NULL,
//   version INTEGER NOT NULL DEFAULT 1,
//   reports INTEGER NOT NULL DEFAULT 0,
//   status TEXT NOT NULL DEFAULT 'active',
//   plays INTEGER NOT NULL DEFAULT 0,
//   likes INTEGER NOT NULL DEFAULT 0,
//   featured INTEGER NOT NULL DEFAULT 0,
//   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
// );
// Veľké hry: CREATE TABLE IF NOT EXISTS game_chunks (game_id INTEGER NOT NULL, chunk_index INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (game_id, chunk_index));
const MAX_BYTES = 10000000;
const SPLIT_OVER = 1800000;
const CHUNK_BYTES = 1500000;
const REPORT_LIMIT = 3;
// Ikona 16×8: mpix:128 znakov 0–6. Staršia 8×8: pixel:#rrggbb:64 znakov 0/1.
const THUMB_PATTERN = /^(mpix:[0-6]{128}|pixel:#[0-9a-f]{6}:[01]{64})$/;
// Predpokladaná schéma:
// feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT, message TEXT, status TEXT DEFAULT 'new', created_at TEXT DEFAULT CURRENT_TIMESTAMP)
// admin_attempts (ip_hash TEXT, day TEXT, attempts INTEGER, PRIMARY KEY (ip_hash, day))
const FEEDBACK_CATEGORIES = ['game_bug', 'translation', 'design', 'idea', 'other'];
const FEEDBACK_DAILY_MAX = 200;
const FEEDBACK_IP_MAX = 5;
const FEEDBACK_MAX_CHARS = 1000;
const ADMIN_MAX_ATTEMPTS = 5;
// Origin chráni pred cudzími webmi v prehliadači, nie pred skriptami mimo prehliadača.
const ALLOWED_ORIGIN = /^(https:\/\/simonolajec\.github\.io|https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
const CATEGORIES = ['arcade', 'strategy', 'multiplayer', 'logic', 'other'];
const STATUSES = ['active', 'hidden'];
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
// Verejný zoznam neprezrádza počet nahlásení ani stav, tie vidí iba správca.
const PUBLIC_COLUMNS = 'id, title, description, category, author, size_bytes, version, created_at, plays, likes, featured, rating_sum, rating_count, thumbnail';
const ADMIN_COLUMNS = `${PUBLIC_COLUMNS}, reports, status`;
// Textová kontrola kódu hry. RTCPeerConnection je zámerne povolené (lokálny multiplayer).
const FORBIDDEN = [
  ['<script src="http', /<script\b[^<>]*?[\s"'\/]src\s*=\s*["']?\s*(?:https?:)?\/\//i],
  ['fetch(', /\bfetch\s*\(/],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['WebSocket', /\bWebSocket\b/],
  ['navigator.sendBeacon', /\bsendBeacon\b/],
  ['window.top.location', /\bwindow\s*\.\s*top\s*\.\s*location\b/],
  ['parent.location', /\bparent\s*\.\s*location\b/]
];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key'
};

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
const clean = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

async function verifyTurnstile(token, request, env) {
  const form = new FormData();
  form.append('secret', env.TURNSTILE_SECRET);
  form.append('response', token);
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) form.append('remoteip', ip);
  const response = await fetch(TURNSTILE_VERIFY_URL, { method: 'POST', body: form });
  const result = await response.json();
  return result.success === true;
}

// Porovnanie hesla v konštantnom čase. Bez nastaveného ADMIN_KEY sa nepustí nikto.
async function isAdmin(request, env) {
  if (!env.ADMIN_KEY) return false;
  let given;
  try {
    given = decodeURIComponent(request.headers.get('X-Admin-Key') || '');
  } catch (err) {
    return false;
  }
  const digest = (value) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  const [a, b] = await Promise.all([digest(given), digest(env.ADMIN_KEY)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

// Delí UTF-8 bajty tak, aby sa nerozrezal viacbajtový znak.
function splitUtf8(bytes) {
  const parts = [];
  const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
  for (let start = 0; start < bytes.length;) {
    let end = Math.min(start + CHUNK_BYTES, bytes.length);
    while (end < bytes.length && (bytes[end] & 0xc0) === 0x80) end--;
    parts.push(decoder.decode(bytes.subarray(start, end)));
    start = end;
  }
  return parts;
}

// Rozdelená hra má v games prázdny html_code.
async function readHtml(game, env) {
  if (game.html_code) return game.html_code;
  const { results } = await env.DB.prepare('SELECT data FROM game_chunks WHERE game_id = ? ORDER BY chunk_index').bind(game.id).all();
  return results.map((row) => row.data).join('');
}

// IPv6: jedna domácnosť má celý blok /64, preto sa počíta iba jeho začiatok.
function ipKey(ip) {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const all = tail === undefined ? left : [...left, ...Array(8 - left.length - right.length).fill('0'), ...right];
  return all.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':');
}

// IP sa neukladá, iba jej solený SHA-256 odtlačok.
async function ipHash(request, env) {
  const ip = ipKey(request.headers.get('CF-Connecting-IP') || 'unknown');
  const text = `${env.IP_SALT || env.TURNSTILE_SECRET || ''}|${ip}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const NOT_DONE = 'NOT EXISTS (SELECT 1 FROM actions_log WHERE ip_hash = ? AND game_id = ? AND action_type = ?)';

// Zmení hru iba prvýkrát pre danú IP. Batch je jedna transakcia, takže ani súbežné požiadavky neprejdú dvakrát.
// set, columns a action pochádzajú vždy z kódu, nie od používateľa.
async function applyOnce(request, env, id, action, set, columns, values = []) {
  const active = await env.DB.prepare("SELECT id FROM games WHERE id = ? AND status = 'active'").bind(id).first();
  if (!active) return json({ error: 'not_found' }, 404);
  const key = [await ipHash(request, env), id, action];
  const [update, , select] = await env.DB.batch([
    env.DB.prepare(`UPDATE games SET ${set} WHERE id = ? AND ${NOT_DONE}`).bind(...values, id, ...key),
    env.DB.prepare(`INSERT INTO actions_log (ip_hash, game_id, action_type, created_at) SELECT ?, ?, ?, CURRENT_TIMESTAMP WHERE ${NOT_DONE}`)
      .bind(...key, ...key),
    env.DB.prepare(`SELECT ${columns} FROM games WHERE id = ?`).bind(id)
  ]);
  return json({ ...select.results[0], duplicate: update.meta.changes === 0 });
}

async function rateGame(id, request, env) {
  const body = await request.json().catch(() => null);
  const stars = body?.stars;
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return json({ error: 'invalid' }, 400);
  return applyOnce(request, env, id, 'rate',
    'rating_sum = COALESCE(rating_sum, 0) + ?, rating_count = COALESCE(rating_count, 0) + 1',
    'rating_sum, rating_count', [stars]);
}

async function createGame(request, env) {
  // JSON escapovanie telo zväčší, preto je limit tela vyšší než limit hry.
  if (Number(request.headers.get('Content-Length')) > MAX_BYTES * 3) return json({ error: 'too_big' }, 413);
  let body;
  try {
    body = await request.json();
  } catch (err) {
    return json({ error: 'invalid' }, 400);
  }
  const title = clean(body?.title, 40);
  const description = clean(body?.description, 160);
  const author = clean(body?.author, 30);
  const category = body?.category;
  const html = typeof body?.html_code === 'string' ? body.html_code : '';
  if (!title || !description || !author || !html.trim() || !CATEGORIES.includes(category)) {
    return json({ error: 'invalid' }, 400);
  }

  if (!env.TURNSTILE_SECRET) return json({ error: 'config' }, 500);
  const token = body.turnstile_token;
  if (typeof token !== 'string' || !token || token.length > 2048 || !(await verifyTurnstile(token, request, env))) {
    return json({ error: 'captcha' }, 403);
  }

  const bytes = new TextEncoder().encode(html);
  const sizeBytes = bytes.length;
  if (sizeBytes > MAX_BYTES) return json({ error: 'too_big' }, 413);
  const found = FORBIDDEN.find(([, pattern]) => pattern.test(html));
  if (found) return json({ error: 'blocked', detail: found[0] }, 422);

  // Neplatná ikona sa zahodí, hra sa nahrá aj bez nej.
  const thumb = body.thumbnail;
  const thumbnail = typeof thumb === 'string' && THUMB_PATTERN.test(thumb) ? thumb : null;

  const split = sizeBytes > SPLIT_OVER;
  // Rozdelená hra je skrytá, kým nie sú uložené všetky časti.
  const result = await env.DB
    .prepare("INSERT INTO games (title, description, category, author, html_code, size_bytes, version, reports, status, created_at, thumbnail) VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?, CURRENT_TIMESTAMP, ?)")
    .bind(title, description, category, author, split ? '' : html, sizeBytes, split ? 'hidden' : 'active', thumbnail)
    .run();
  const id = result.meta.last_row_id;
  if (split) {
    try {
      const insert = env.DB.prepare('INSERT INTO game_chunks (game_id, chunk_index, data) VALUES (?, ?, ?)');
      await env.DB.batch([
        ...splitUtf8(bytes).map((part, index) => insert.bind(id, index, part)),
        env.DB.prepare("UPDATE games SET status = 'active' WHERE id = ?").bind(id)
      ]);
    } catch (err) {
      await env.DB.prepare('DELETE FROM games WHERE id = ?').bind(id).run();
      throw err;
    }
  }
  return json({ id }, 201);
}

const reportGame = (id, request, env) => applyOnce(request, env, id, 'report',
  "reports = reports + 1, status = CASE WHEN reports + 1 >= ? THEN 'hidden' ELSE status END",
  'reports, status', [REPORT_LIMIT]);

// action je vždy iba 'like' alebo 'play' (z regexu cesty).
const bumpCounter = (id, action, request, env) => applyOnce(request, env, id, action,
  `${action}s = COALESCE(${action}s, 0) + 1`, `${action}s`);

async function createFeedback(request, env) {
  const body = await request.json().catch(() => null);
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!message || message.length > FEEDBACK_MAX_CHARS || !FEEDBACK_CATEGORIES.includes(body?.category)) {
    return json({ error: 'invalid' }, 400);
  }
  // Limit na IP (deň v UTC) používa tabuľku admin_attempts s predponou 'fb:', schéma D1 sa nemení.
  const { attempts } = await env.DB
    .prepare('INSERT INTO admin_attempts (ip_hash, day, attempts) VALUES (?, ?, 1) ON CONFLICT (ip_hash, day) DO UPDATE SET attempts = attempts + 1 RETURNING attempts')
    .bind(`fb:${await ipHash(request, env)}`, new Date().toISOString().slice(0, 10)).first();
  if (attempts > FEEDBACK_IP_MAX) return json({ error: 'daily_limit' }, 429);
  // Denný strop pre celú appku, aby sa databáza nedala zaplaviť.
  const result = await env.DB
    .prepare("INSERT INTO feedback (category, message, status, created_at) SELECT ?, ?, 'new', CURRENT_TIMESTAMP WHERE (SELECT COUNT(*) FROM feedback WHERE created_at >= date('now')) < ?")
    .bind(body.category, message, FEEDBACK_DAILY_MAX).run();
  return result.meta.changes ? json({ ok: true }, 201) : json({ error: 'too_many' }, 429);
}

async function handleAdmin(request, env, path) {
  // Pokus sa započíta pred overením (súbežné požiadavky limit neobídu), po správnom hesle sa vráti.
  const key = [await ipHash(request, env), new Date().toISOString().slice(0, 10)];
  const { attempts } = await env.DB
    .prepare('INSERT INTO admin_attempts (ip_hash, day, attempts) VALUES (?, ?, 1) ON CONFLICT (ip_hash, day) DO UPDATE SET attempts = attempts + 1 RETURNING attempts')
    .bind(...key).first();
  if (attempts > ADMIN_MAX_ATTEMPTS) return json({ error: 'locked' }, 429);
  if (!(await isAdmin(request, env))) return json({ error: 'unauthorized' }, 401);
  await env.DB.prepare('UPDATE admin_attempts SET attempts = attempts - 1 WHERE ip_hash = ? AND day = ?').bind(...key).run();

  if (request.method === 'GET' && path === '/api/admin/feedback') {
    const { results } = await env.DB.prepare('SELECT id, category, message, status, created_at FROM feedback ORDER BY id DESC LIMIT 200').all();
    return json({ feedback: results });
  }
  const feedbackMatch = path.match(/^\/api\/admin\/feedback\/(\d+)(\/done)?$/);
  if (feedbackMatch && request.method === (feedbackMatch[2] ? 'POST' : 'DELETE')) {
    const sql = feedbackMatch[2] ? "UPDATE feedback SET status = 'done' WHERE id = ?" : 'DELETE FROM feedback WHERE id = ?';
    const result = await env.DB.prepare(sql).bind(Number(feedbackMatch[1])).run();
    return result.meta.changes ? json({ ok: true }) : json({ error: 'not_found' }, 404);
  }

  if (request.method === 'GET' && path === '/api/admin/games') {
    const { results } = await env.DB.prepare(`SELECT ${ADMIN_COLUMNS} FROM games ORDER BY id DESC`).all();
    return json({ games: results });
  }

  const statusMatch = path.match(/^\/api\/admin\/games\/(\d+)\/status$/);
  if (request.method === 'POST' && statusMatch) {
    const body = await request.json().catch(() => null);
    if (!STATUSES.includes(body?.status)) return json({ error: 'invalid' }, 400);
    // Obnovenie vynuluje nahlásenia, inak by hru hneď ďalšie nahlásenie znova skrylo.
    const result = await env.DB
      .prepare("UPDATE games SET status = ?1, reports = CASE WHEN ?1 = 'active' THEN 0 ELSE reports END WHERE id = ?2")
      .bind(body.status, Number(statusMatch[1]))
      .run();
    return result.meta.changes ? json({ ok: true }) : json({ error: 'not_found' }, 404);
  }

  const featuredMatch = path.match(/^\/api\/admin\/games\/(\d+)\/featured$/);
  if (request.method === 'POST' && featuredMatch) {
    const body = await request.json().catch(() => null);
    if (body?.featured !== 0 && body?.featured !== 1) return json({ error: 'invalid' }, 400);
    const result = await env.DB.prepare('UPDATE games SET featured = ? WHERE id = ?')
      .bind(body.featured, Number(featuredMatch[1])).run();
    return result.meta.changes ? json({ ok: true }) : json({ error: 'not_found' }, 404);
  }

  const editMatch = path.match(/^\/api\/admin\/games\/(\d+)\/edit$/);
  if (request.method === 'POST' && editMatch) {
    const body = await request.json().catch(() => null);
    const title = clean(body?.title, 40);
    const description = clean(body?.description, 160);
    if (!title || !description || !CATEGORIES.includes(body?.category)) return json({ error: 'invalid' }, 400);
    const result = await env.DB.prepare('UPDATE games SET title = ?, description = ?, category = ? WHERE id = ?')
      .bind(title, description, body.category, Number(editMatch[1])).run();
    return result.meta.changes ? json({ ok: true }) : json({ error: 'not_found' }, 404);
  }

  const gameMatch = path.match(/^\/api\/admin\/games\/(\d+)$/);
  // Kód hry pre správcu, aj keď je skrytá. Nezapočíta sa do hraní.
  if (request.method === 'GET' && gameMatch) {
    const game = await env.DB.prepare('SELECT id, html_code FROM games WHERE id = ?').bind(Number(gameMatch[1])).first();
    return game ? json({ id: game.id, html_code: await readHtml(game, env) }) : json({ error: 'not_found' }, 404);
  }
  if (request.method === 'DELETE' && gameMatch) {
    const [, , result] = await env.DB.batch([
      env.DB.prepare('DELETE FROM game_chunks WHERE game_id = ?').bind(Number(gameMatch[1])),
      env.DB.prepare('DELETE FROM actions_log WHERE game_id = ?').bind(Number(gameMatch[1])),
      env.DB.prepare('DELETE FROM games WHERE id = ?').bind(Number(gameMatch[1]))
    ]);
    return result.meta.changes ? json({ ok: true }) : json({ error: 'not_found' }, 404);
  }

  return json({ error: 'not_found' }, 404);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (request.method !== 'GET' && !ALLOWED_ORIGIN.test(request.headers.get('Origin') || '')) {
      return json({ error: 'origin' }, 403);
    }
    try {
      if (request.method === 'POST' && path === '/api/feedback') return await createFeedback(request, env);
      if (path.startsWith('/api/admin/')) return await handleAdmin(request, env, path);
      if (request.method === 'GET' && path === '/api/games') {
        const { results } = await env.DB
          .prepare(`SELECT ${PUBLIC_COLUMNS} FROM games WHERE status = 'active' ORDER BY featured DESC, id DESC LIMIT 200`)
          .all();
        return json({ games: results });
      }
      const match = path.match(/^\/api\/games\/(\d+)$/);
      if (request.method === 'GET' && match) {
        // Skrytá hra sa nedá stiahnuť ani priamym odkazom.
        const game = await env.DB
          .prepare("SELECT id, html_code FROM games WHERE id = ? AND status = 'active'")
          .bind(Number(match[1]))
          .first();
        return game ? json({ id: game.id, html_code: await readHtml(game, env) }) : json({ error: 'not_found' }, 404);
      }
      const rateMatch = path.match(/^\/api\/games\/(\d+)\/rate$/);
      if (request.method === 'POST' && rateMatch) return await rateGame(Number(rateMatch[1]), request, env);
      const counterMatch = path.match(/^\/api\/games\/(\d+)\/(like|play)$/);
      if (request.method === 'POST' && counterMatch) {
        return await bumpCounter(Number(counterMatch[1]), counterMatch[2], request, env);
      }
      const reportMatch = path.match(/^\/api\/games\/(\d+)\/report$/);
      if (request.method === 'POST' && reportMatch) return await reportGame(Number(reportMatch[1]), request, env);
      if (request.method === 'POST' && path === '/api/games') return await createGame(request, env);
      return json({ error: 'not_found' }, 404);
    } catch (err) {
      console.error(err);
      return json({ error: 'server' }, 500);
    }
  }
};
