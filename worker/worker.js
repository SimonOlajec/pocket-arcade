// Cloudflare Worker pre Pocket Arcade. D1 binding: DB.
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
//   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
// );
const MAX_BYTES = 1900000;
const CATEGORIES = ['arcade', 'logic', 'other'];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
const clean = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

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
  const sizeBytes = new TextEncoder().encode(html).length;
  if (sizeBytes > MAX_BYTES) return json({ error: 'too_big' }, 413);

  const result = await env.DB
    .prepare("INSERT INTO games (title, description, category, author, html_code, size_bytes, version, reports, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, 0, 'active', CURRENT_TIMESTAMP)")
    .bind(title, description, category, author, html, sizeBytes)
    .run();
  return json({ id: result.meta.last_row_id }, 201);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    try {
      if (request.method === 'GET' && path === '/api/games') {
        const { results } = await env.DB
          .prepare('SELECT id, title, description, category, author, size_bytes, version, reports, status, created_at FROM games ORDER BY id DESC LIMIT 200')
          .all();
        return json({ games: results });
      }
      const match = path.match(/^\/api\/games\/(\d+)$/);
      if (request.method === 'GET' && match) {
        const game = await env.DB.prepare('SELECT id, html_code FROM games WHERE id = ?').bind(Number(match[1])).first();
        return game ? json(game) : json({ error: 'not_found' }, 404);
      }
      if (request.method === 'POST' && path === '/api/games') return await createGame(request, env);
      return json({ error: 'not_found' }, 404);
    } catch (err) {
      console.error(err);
      return json({ error: 'server' }, 500);
    }
  }
};
