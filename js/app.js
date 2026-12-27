(() => {
  const $ = (sel) => document.querySelector(sel);

  function gamePage(title, body, script) {
    return `<!DOCTYPE html><html lang="${currentLang}"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
html,body{margin:0;height:100%;overscroll-behavior:none;background:#0f172a;color:#f1f5f9;font-family:system-ui,sans-serif}
body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;text-align:center;touch-action:manipulation;user-select:none}
h2{color:#22d3ee;margin:0}p{font-size:20px;margin:0;padding:0 12px}
button,input{font:600 20px system-ui,sans-serif;border:0;border-radius:12px;padding:14px 22px}
button{background:#22d3ee;color:#0f172a}
button:active{transform:scale(.97)}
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
    { id: 'demo-clicker', titleKey: 'clicker.title', catKey: 'cat.arcade', build: clickerGame },
    { id: 'demo-guess', titleKey: 'guess.title', catKey: 'cat.logic', build: guessGame }
  ];

  const LOOKS = {
    'demo-clicker': { icon: '👆', color: 'linear-gradient(135deg,#22d3ee,#3b82f6)' },
    'demo-guess': { icon: '🎯', color: 'linear-gradient(135deg,#f472b6,#8b5cf6)' }
  };
  const DEFAULT_LOOK = { icon: '🎮', color: 'linear-gradient(135deg,#34d399,#0ea5e9)' };

  const THEME_KEY = 'pocket-arcade-theme';
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    $('#btn-theme').textContent = theme === 'light' ? '🌙' : '☀️';
    $('meta[name="theme-color"]').content = theme === 'light' ? '#f8fafc' : '#0f172a';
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

  function card(game, buttons) {
    const el = document.createElement('article');
    el.className = 'card';
    const look = LOOKS[game.id] || DEFAULT_LOOK;
    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.style.background = look.color;
    avatar.textContent = look.icon;
    avatar.setAttribute('aria-hidden', 'true');
    const title = document.createElement('h2');
    title.textContent = t(game.titleKey);
    const cat = document.createElement('p');
    cat.className = 'cat';
    cat.textContent = t(game.catKey);
    const actions = document.createElement('div');
    actions.className = 'card-actions';
    actions.append(...buttons);
    el.append(avatar, title, cat, actions);
    return el;
  }

  function play(game, html) {
    $('#modal-title').textContent = t(game.titleKey);
    $('#game-frame').srcdoc = html;
    $('#modal').hidden = false;
    document.body.classList.add('no-scroll');
    $('#btn-close').focus();
  }

  function closeGame() {
    $('#modal').hidden = true;
    $('#game-frame').srcdoc = '';
    document.body.classList.remove('no-scroll');
  }

  async function download(game) {
    try {
      await DB.saveGame({ id: game.id, titleKey: game.titleKey, catKey: game.catKey, html: game.build() });
      showStatus('msg.saved');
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

    $('#catalog-list').replaceChildren(...DEMOS.map((game) => {
      const have = ids.has(game.id);
      const dl = button(have ? 'game.downloaded' : 'game.download', '', () => download(game));
      dl.disabled = have;
      return card(game, [button('game.play', 'primary', () => play(game, game.build())), dl]);
    }));

    const offline = saved.map((game) => card(game, [
      button('game.play', 'primary', () => play(game, game.html)),
      button('game.delete', 'danger', () => remove(game))
    ]));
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

  function submitUpload(event) {
    event.preventDefault();
    const file = event.target.elements.file.files[0];
    if (!file || !/\.html?$/i.test(file.name)) return showStatus('upload.badType');
    if (file.size > CONFIG.MAX_GAME_BYTES) return showStatus('upload.tooBig');
    showStatus('upload.soon');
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
  render();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.error(err));
  }
})();
