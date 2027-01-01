// Bezpečnostný obal hier, SDK mostík a šablóna. Obal sa pridáva až pri spustení, do 1,9 MB sa neráta.
const SDK = (() => {
  const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; connect-src 'none';";

  // Beží vo vnútri iframe ešte pred kódom hry.
  const CLIENT = `(() => {
  let ready = false;
  const waiting = [];
  const info = () => ({ theme: api.theme, lang: api.lang, data: api.data });
  const api = {
    theme: 'dark', lang: 'sk', data: null,
    onReady(fn) { if (ready) fn(info()); else waiting.push(fn); },
    save(data) { api.data = data; parent.postMessage({ type: 'PA_SAVE', data }, '*'); }
  };
  window.addEventListener('message', (e) => {
    if (e.source !== parent || !e.data || e.data.type !== 'PA_INIT') return;
    api.theme = e.data.theme;
    api.lang = e.data.lang;
    api.data = e.data.data;
    ready = true;
    waiting.splice(0).forEach((fn) => fn(info()));
  });
  window.PocketArcade = api;
})();`;

  // Náhľad: po chvíli pošle obsah prvého <canvas> hry (beží pred kódom hry).
  const PROBE = `;setTimeout(() => {
    const c = document.querySelector('canvas');
    let data = null;
    try { data = c && c.toDataURL(); } catch (e) {}
    parent.postMessage({ type: 'PA_THUMB', data }, '*');
  }, 1500);`;

  // CSP musí byť úplne na začiatku, aby ju kód hry nemohol predbehnúť.
  const wrap = (html, extra = '') => `<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="${CSP}"><script>${CLIENT}${extra}<\/script>
${html.replace(/^\uFEFF/, '')}`;

  function template() {
    const text = JSON.stringify({ score: t('template.score'), add: t('template.add') });
    return `<!DOCTYPE html>
<html lang="${currentLang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t('template.title')}</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-content: center; gap: 16px; text-align: center; font: 20px system-ui, sans-serif; background: #101016; color: #f2f2f5; }
  body.light { background: #eee5d3; color: #1e2a33; }
  button { font: inherit; padding: 16px 24px; }
</style>
</head>
<body>
<div id="out"></div>
<button id="add" disabled></button>
<script>
const TEXT = ${text};
const out = document.getElementById('out');
const add = document.getElementById('add');
let score = 0;

function show() { out.textContent = TEXT.score + ': ' + score; }

function start(info) {
  // info.theme: 'dark' alebo 'light', info.lang: 'sk', info.data: uložené dáta alebo null
  document.body.classList.toggle('light', info.theme === 'light');
  score = (info.data && info.data.score) || 0;
  add.disabled = false;
  show();
}

add.textContent = TEXT.add;
add.onclick = () => {
  score++;
  show();
  if (window.PocketArcade) PocketArcade.save({ score });
};

// Mimo Pocket Arcade (súbor otvorený priamo) hra beží bez ukladania.
if (window.PocketArcade) PocketArcade.onReady(start);
else start({ theme: 'dark', lang: 'sk', data: null });
<\/script>
</body>
</html>
`;
  }

  return { wrap, template, PROBE };
})();
