// Cloudflare Worker pre Pocket Arcade. D1 binding: DB.
// Tajné premenné (Settings → Variables and Secrets): TURNSTILE_SECRET, ADMIN_KEY.
// Očakávaná tabuľka (ak ešte neexistuje, spusti v D1 konzole):
// CREATE TABLE IF NOT EXISTS games (
//   id INTEGER PRIMARY KEY AUTOINCREMENT,
//   title TEXT NOT NULL,
//   description TEXT NOT NULL,
//   category TEXT NOT NULL,
//   author TEXT NOT NULL,
//   html_code TEXT NOT NULL,
//   size_bytes INTEGER NOT NULL,
//   version INTEGER NOT NULL DEFAULT 1,
//   reports INTEGER NOT NULL DEFAULT 0,
//   status TEXT NOT NULL DEFAULT 'active',
//   plays INTEGER NOT NULL DEFAULT 0,
//   likes INTEGER NOT NULL DEFAULT 0,
//   featured INTEGER NOT NULL DEFAULT 0,
//   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
// );
const MAX_BYTES = 1900000;
const REPORT_LIMIT = 3;
const CATEGORIES = ['arcade', 'strategy', 'multiplayer', 'logic', 'other'];
const STATUSES = ['active', 'hidden'];
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const LIST_COLUMNS = 'id, title, description, category, author, size_bytes, version, reports, status, created_at, plays, likes, featured';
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

  const sizeBytes = new TextEncoder().encode(html).length;
  if (sizeBytes > MAX_BYTES) return json({ error: 'too_big' }, 413);
  const found = FORBIDDEN.find(([, pattern]) => pattern.test(html));
  if (found) return json({ error: 'blocked', detail: found[0] }, 422);

  const result = await env.DB
    .prepare("INSERT INTO games (title, description, category, author, html_code, size_bytes, version, reports, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, 0, 'active', CURRENT_TIMESTAMP)")
    .bind(title, description, category, author, html, sizeBytes)
    .run();
  return json({ id: result.meta.last_row_id }, 201);
}

async function reportGame(id, env) {
  const game = await env.DB
    .prepare("UPDATE games SET reports = reports + 1, status = CASE WHEN reports + 1 >= ?1 THEN 'hidden' ELSE status END WHERE id = ?2 AND status = 'active' RETURNING reports, status")
    .bind(REPORT_LIMIT, id)
    .first();
  return game ? json(game) : json({ error: 'not_found' }, 404);
}

// column je vždy iba 'plays' alebo 'likes' (z kódu, nie od používateľa).
async function bumpCounter(id, column, env) {
  const game = await env.DB
    .prepare(`UPDATE games SET ${column} = COALESCE(${column}, 0) + 1 WHERE id = ? AND status = 'active' RETURNING ${column}`)
    .bind(id)
    .first();
  return game ? json(game) : json({ error: 'not_found' }, 404);
}

async function handleAdmin(request, env, path) {
  if (!(await isAdmin(request, env))) return json({ error: 'unauthorized' }, 401);

  if (request.method === 'GET' && path === '/api/admin/games') {
    const { results } = await env.DB.prepare(`SELECT ${LIST_COLUMNS} FROM games ORDER BY id DESC`).all();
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
    return game ? json(game) : json({ error: 'not_found' }, 404);
  }
  if (request.method === 'DELETE' && gameMatch) {
    const result = await env.DB.prepare('DELETE FROM games WHERE id = ?').bind(Number(gameMatch[1])).run();
    return result.meta.changes ? json({ ok: true }) : json({ error: 'not_found' }, 404);
  }

  return json({ error: 'not_found' }, 404);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    try {
      if (path.startsWith('/api/admin/')) return await handleAdmin(request, env, path);
      if (request.method === 'GET' && path === '/api/games') {
        const { results } = await env.DB
          .prepare(`SELECT ${LIST_COLUMNS} FROM games WHERE status = 'active' ORDER BY featured DESC, id DESC LIMIT 200`)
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
        return game ? json(game) : json({ error: 'not_found' }, 404);
      }
      const counterMatch = path.match(/^\/api\/games\/(\d+)\/(like|play)$/);
      if (request.method === 'POST' && counterMatch) {
        return await bumpCounter(Number(counterMatch[1]), `${counterMatch[2]}s`, env);
      }
      const reportMatch = path.match(/^\/api\/games\/(\d+)\/report$/);
      if (request.method === 'POST' && reportMatch) return await reportGame(Number(reportMatch[1]), env);
      if (request.method === 'POST' && path === '/api/games') return await createGame(request, env);
      return json({ error: 'not_found' }, 404);
    } catch (err) {
      console.error(err);
      return json({ error: 'server' }, 500);
    }
  }
};
