(() => {
  const $ = (sel) => document.querySelector(sel);

  function gamePage(title, body, script) {
    return `<!DOCTYPE html><html lang="${currentLang}"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
html,body{margin:0;height:100%;overscroll-behavior:none;background:#101016;color:#f2f2f5;font-family:system-ui,sans-serif}
body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;text-align:center;touch-action:manipulation;user-select:none}
h2{color:#ff5a36;margin:0}p{font-size:20px;margin:0;padding:0 12px}
button,input{font:700 20px system-ui,sans-serif;border:0;border-radius:2px;padding:14px 22px}
button{background:#ff5a36;color:#101016;box-shadow:4px 4px 0 #56566a}
button:active{transform:translate(4px,4px);box-shadow:none}
button:disabled{opacity:.5}
input{width:120px;text-align:center}
</style></head><body><h2>${title}</h2>${body}<script>${script}<\/script></body></html>`;
  }

  function clickerGame() {
    return gamePage(t('clicker.title'),
      `<p>${t('clicker.score')}: <b id="s">0</b></p>
<button id="hit">${t('clicker.hit')}</button>
<button id="reset">${t('clicker.reset')}</button>`,
      `let n=0;const s=document.getElementById('s');
document.getElementById('hit').onclick=()=>{s.textContent=++n};
document.getElementById('reset').onclick=()=>{s.textContent=n=0};`);
  }

  function guessGame() {
    const text = JSON.stringify({
      higher: t('guess.higher'), lower: t('guess.lower'),
      win: t('guess.win'), invalid: t('guess.invalid')
    });
    return gamePage(t('guess.title'),
      `<p id="m">${t('guess.intro')}</p>
<input id="i" type="number" inputmode="numeric" min="1" max="100">
<button id="c">${t('guess.check')}</button>
<button id="r">${t('guess.again')}</button>`,
      `const T=${text},intro=${JSON.stringify(t('guess.intro'))};
const m=document.getElementById('m'),i=document.getElementById('i'),c=document.getElementById('c');
let secret,tries;
function start(){secret=1+Math.floor(Math.random()*100);tries=0;m.textContent=intro;i.value='';c.disabled=false}
function check(){const v=Number(i.value);
if(!Number.isInteger(v)||v<1||v>100){m.textContent=T.invalid;return}
tries++;
if(v===secret){m.textContent=T.win+' '+tries;c.disabled=true}
else{m.textContent=v<secret?T.higher:T.lower;i.select()}}
c.onclick=check;
i.onkeydown=e=>{if(e.key==='Enter'&&!c.disabled)check()};
document.getElementById('r').onclick=start;
start();`);
  }

  const DEMOS = [
    { id: 'demo-clicker', no: 1, titleKey: 'clicker.title', descKey: 'clicker.desc', catKey: 'cat.arcade', build: clickerGame },
    { id: 'demo-guess', no: 2, titleKey: 'guess.title', descKey: 'guess.desc', catKey: 'cat.logic', build: guessGame }
  ];

  let online = []; // hry z databázy (bez html_code)

  // Pixel-art náhľady: [oranžová časť, svetlá časť] v mriežke 32x18
  const ART = {
    'demo-clicker': ['M13 6h6v1h2v4H11V7h2z', 'M9 11h14v4H9zM15 1h2v3h-2zM10 3h2v2h-2zM20 3h2v2h-2z'],
    'demo-guess': ['M12 3h8v2h2v5h-4v2h-4V8h4V5h-4v2h-4V5h2zM14 14h4v3h-4z', 'M5 8h2v2H5zM25 8h2v2h-2z']
  };
  const DEFAULT_ART = ['M9 5h14v2h2v8h-4v-3H11v3H7V7h2z', 'M11 8h4v2h-4zM19 8h2v2h-2z'];

  const THEME_KEY = 'pocket-arcade-theme';
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    $('#btn-theme').textContent = theme === 'light' ? '☾' : '☀';
    $('meta[name="theme-color"]').content = theme === 'light' ? '#eee5d3' : '#18181f';
  }

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (err) {
      console.error(err);
    }
  }

  let installEvent = null;
  function setInstallEvent(event) {
    installEvent = event;
    $('#install-banner').hidden = !event;
  }

  async function installApp() {
    if (!installEvent) return;
    const event = installEvent;
    setInstallEvent(null); // udalosť sa dá použiť iba raz
    await event.prompt();
  }

  let statusTimer;
  function showStatus(key) {
    const el = $('#status');
    el.textContent = t(key);
    // tyrkysová iba pre pozitívne stavy
    el.classList.toggle('ok', ['msg.saved', 'msg.gameUpdated', 'msg.deleted', 'msg.updated', 'upload.done'].includes(key));
    el.hidden = false;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { el.hidden = true; }, 4000);
  }

  function button(key, cls, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn ${cls}`;
    b.textContent = t(key);
    b.addEventListener('click', onClick);
    return b;
  }

  function textEl(tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    return el;
  }

  function card(game, buttons, isSaved) {
    const entry = DEMOS.find((d) => d.id === game.id);
    const el = textEl('article', isSaved ? 'card saved' : 'card', '');
    const [main, light] = ART[game.id] || DEFAULT_ART;
    const thumb = textEl('div', 'thumb', '');
    thumb.setAttribute('aria-hidden', 'true');
    thumb.innerHTML = `<svg viewBox="0 0 32 18" shape-rendering="crispEdges"><path fill="#ff5a36" d="${main}"/><path fill="#f2f2f5" d="${light}"/></svg>`;
    const no = entry ? entry.no : game.remoteId && game.remoteId + DEMOS.length;
    const number = no ? String(no).padStart(3, '0') : '---';
    const meta = textEl('div', 'meta', '');
    meta.append(
      textEl('span', 'no', `${t('card.no')} ${number}`),
      textEl('span', isSaved ? 'badge ok' : 'badge', t(isSaved ? 'badge.saved' : 'badge.available'))
    );
    const actions = textEl('div', 'card-actions', '');
    actions.append(...buttons);
    el.append(thumb, meta, textEl('h2', '', game.title || t(game.titleKey)));
    const desc = entry ? t(entry.descKey) : game.desc;
    if (desc) el.append(textEl('p', 'desc', desc));
    const category = t(game.catKey);
    el.append(textEl('p', 'cat', game.author ? `${category} · ${game.author}` : category), actions);
    return el;
  }

  function play(game, html) {
    $('#modal-title').textContent = game.title || t(game.titleKey);
    $('meta[name="theme-color"]').content = '#0d0f12';
    $('#game-frame').srcdoc = html;
    $('#modal').hidden = false;
    document.body.classList.add('no-scroll');
    $('#btn-close').focus();
  }

  function closeGame() {
    $('#modal').hidden = true;
    $('#game-frame').srcdoc = '';
    document.body.classList.remove('no-scroll');
    applyTheme(document.documentElement.dataset.theme);
  }

  // Vstavaná hra sa vygeneruje, online hra sa stiahne z databázy.
  const getHtml = async (game) => (game.build ? game.build() : (await API.getGame(game.remoteId)).html_code);

  async function playFromCatalog(game) {
    try {
      play(game, await getHtml(game));
    } catch (err) {
      console.error(err);
      showStatus('msg.apiError');
    }
  }

  async function loadCatalog() {
    try {
      online = (await API.listGames()).map((g) => ({
        id: `db-${g.id}`, remoteId: g.id, title: g.title, desc: g.description,
        author: g.author, catKey: `cat.${g.category}`
      }));
      await render();
    } catch (err) {
      console.error(err);
      showStatus('msg.apiError');
    }
  }

  // Uloží alebo prepíše hru aktuálnou verziou z katalógu.
  async function save(game, messageKey) {
    let html;
    try {
      html = await getHtml(game);
    } catch (err) {
      console.error(err);
      showStatus('msg.apiError');
      return;
    }
    try {
      const { id, remoteId, titleKey, title, desc, author, catKey } = game;
      await DB.saveGame({ id, remoteId, titleKey, title, desc, author, catKey, html });
      showStatus(messageKey);
      await render();
    } catch (err) {
      console.error(err);
      showStatus('msg.dbError');
    }
  }

  async function remove(game) {
    if (!confirm(t('game.confirmDelete'))) return;
    try {
      await DB.deleteGame(game.id);
      showStatus('msg.deleted');
      await render();
    } catch (err) {
      console.error(err);
      showStatus('msg.dbError');
    }
  }

  async function render() {
    let saved = [];
    try {
      saved = await DB.getAllGames();
    } catch (err) {
      console.error(err);
      showStatus('msg.dbError');
    }
    const ids = new Set(saved.map((g) => g.id));

    $('#catalog-list').replaceChildren(...[...DEMOS, ...online].map((game) => {
      const have = ids.has(game.id);
      const dl = button(have ? 'game.downloaded' : 'game.download', '', () => save(game, 'msg.saved'));
      dl.disabled = have;
      return card(game, [button('game.play', 'primary', () => playFromCatalog(game)), dl], have);
    }));

    const offline = saved.map((game) => {
      const latest = DEMOS.find((d) => d.id === game.id) || (game.remoteId ? game : null);
      const update = button('game.update', '', () => save(latest, 'msg.gameUpdated'));
      update.disabled = !latest;
      return card(game, [
        button('game.play', 'primary', () => play(game, game.html)),
        update,
        button('game.delete', 'danger', () => remove(game))
      ], true);
    });
    if (!offline.length) {
      const empty = document.createElement('p');
      empty.textContent = t('offline.empty');
      offline.push(empty);
    }
    $('#offline-list').replaceChildren(...offline);
  }

  function showTab(name) {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.panel').forEach((p) => { p.hidden = p.id !== `tab-${name}`; });
  }

  // Vybraný súbor má prednosť pred vloženým kódom.
  async function submitUpload(event) {
    event.preventDefault();
    const form = event.target;
    const { title, description, category, author, file, code } = form.elements;
    const picked = file.files[0];
    if (![title, description, author].every((field) => field.value.trim())) return showStatus('upload.missing');
    if (picked && !/\.html?$/i.test(picked.name)) return showStatus('upload.badType');
    if (picked && picked.size > CONFIG.MAX_GAME_BYTES) return showStatus('upload.tooBig');
    const submit = form.querySelector('button');
    submit.disabled = true;
    try {
      const html = picked ? await picked.text() : code.value;
      if (!html.trim()) return showStatus('upload.noCode');
      if (new Blob([html]).size > CONFIG.MAX_GAME_BYTES) return showStatus('upload.tooBig');
      showStatus('upload.sending');
      await API.uploadGame({
        title: title.value.trim(), description: description.value.trim(),
        category: category.value, author: author.value.trim(), html_code: html
      });
      form.reset();
      showTab('catalog');
      await loadCatalog();
      showStatus('upload.done');
    } catch (err) {
      console.error(err);
      showStatus(err.message === 'too_big' ? 'upload.tooBig' : 'upload.fail');
    } finally {
      submit.disabled = false;
    }
  }

  // Vynútená aktualizácia: SW stiahne nanovo všetky súbory, potom sa stránka obnoví.
  async function forceUpdate() {
    try {
      const reg = await navigator.serviceWorker.getRegistration('./');
      if (!reg || !reg.active || !navigator.onLine) throw new Error('offline');
      await reg.update();
      const worker = reg.installing || reg.waiting || reg.active;
      const ok = await new Promise((resolve) => {
        const channel = new MessageChannel();
        const timer = setTimeout(() => resolve(false), 10000);
        channel.port1.onmessage = (e) => { clearTimeout(timer); resolve(e.data); };
        worker.postMessage('refresh', [channel.port2]);
      });
      if (!ok) throw new Error('refresh');
      showStatus('msg.updated');
      location.reload();
    } catch (err) {
      console.error(err);
      showStatus('msg.updateFail');
    }
  }

  applyI18n();
  applyTheme(document.documentElement.dataset.theme);
  const updateNetStatus = () => { $('#net-status').hidden = navigator.onLine; };
  window.addEventListener('online', updateNetStatus);
  window.addEventListener('offline', updateNetStatus);
  updateNetStatus();
  $('#btn-theme').addEventListener('click', toggleTheme);
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    setInstallEvent(e);
  });
  window.addEventListener('appinstalled', () => setInstallEvent(null));
  $('#btn-install').addEventListener('click', installApp);
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $('#btn-close').addEventListener('click', closeGame);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal').hidden) closeGame(); });
  $('#upload-form').addEventListener('submit', submitUpload);
  $('#btn-update').addEventListener('click', forceUpdate);
  window.addEventListener('online', loadCatalog);
  render().then(loadCatalog);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.error(err));
  }
})();
