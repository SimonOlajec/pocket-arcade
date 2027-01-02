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
const put=v=>{s.textContent=n=v};
const keep=()=>PocketArcade.save({score:n});
document.getElementById('hit').onclick=()=>{put(n+1);keep()};
document.getElementById('reset').onclick=()=>{put(0);keep()};
PocketArcade.onReady(i=>put((i.data&&i.data.score)||0));`);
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
  let savedIds = new Set(); // ID hier uložených offline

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
  function showStatus(key, detail) {
    const el = $('#status');
    el.textContent = detail ? `${t(key)} ${detail}` : t(key);
    // tyrkysová iba pre pozitívne stavy
    el.classList.toggle('ok', ['msg.saved', 'msg.gameUpdated', 'msg.deleted', 'msg.updated', 'msg.reported', 'upload.done', 'admin.done', 'guide.copied', 'msg.rated', 'msg.exported', 'msg.imported', 'offline.upToDate', 'msg.allDeleted', 'msg.saveReset', 'fb.sent'].includes(key));
    el.hidden = false;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { el.hidden = true; }, detail ? 10000 : 4000);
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
    thumb.innerHTML = iconSvg(game.thumbnail)
      || `<svg viewBox="0 0 32 18" shape-rendering="crispEdges"><path fill="#ff5a36" d="${main}"/><path fill="#f2f2f5" d="${light}"/></svg>`;
    const no = entry ? entry.no : game.remoteId && game.remoteId + DEMOS.length;
    const number = no ? String(no).padStart(3, '0') : '---';
    const meta = textEl('div', 'meta', '');
    meta.append(
      textEl('span', 'no', `${t('card.no')} ${number}`),
      textEl('span', isSaved ? 'badge ok' : 'badge', t(isSaved ? 'badge.saved' : 'badge.available'))
    );
    if (game.featured) meta.firstChild.after(textEl('span', 'badge top-pick', t('badge.top')));
    const actions = textEl('div', 'card-actions', '');
    actions.append(...buttons);
    el.append(thumb, meta, textEl('h2', '', game.title || t(game.titleKey)));
    const desc = entry ? t(entry.descKey) : game.desc;
    if (desc) el.append(textEl('p', 'desc', desc));
    const category = t(game.catKey);
    el.append(textEl('p', 'cat', game.author ? `${category} · ${game.author}` : category), actions);
    return el;
  }

  let session = null; // práve otvorená hra: { id, data }

  // Každé spustenie dostane nový iframe, takže správy starej hry sa nepripíšu novej.
  function replaceFrame(setup) {
    const old = $('#game-frame');
    const frame = old.cloneNode(false);
    frame.removeAttribute('srcdoc');
    if (setup) setup(frame);
    old.replaceWith(frame);
  }

  async function play(game, html) {
    let data = null;
    try {
      data = await DB.getSave(game.id);
    } catch (err) {
      console.error(err);
      showStatus('msg.dbError');
    }
    const current = { id: game.id, data };
    session = current;
    $('#modal-title').textContent = game.title || t(game.titleKey);
    $('meta[name="theme-color"]').content = '#0d0f12';
    replaceFrame((frame) => {
      frame.addEventListener('load', () => {
        if (session !== current) return;
        const theme = document.documentElement.dataset.theme;
        frame.contentWindow.postMessage({ type: 'PA_INIT', theme, lang: currentLang, data: current.data, netRole: NET.role() }, '*');
      });
      frame.srcdoc = SDK.wrap(html);
    });
    $('#modal').hidden = false;
    document.body.classList.add('no-scroll');
    $('#btn-close').focus();
  }

  function closeGame() {
    session = null;
    closeQr();
    if (document.fullscreenElement) document.exitFullscreen().catch((err) => console.error(err));
    $('#modal').hidden = true;
    replaceFrame();
    document.body.classList.remove('no-scroll');
    applyTheme(document.documentElement.dataset.theme);
    // Po hraní sa obnoví veľkosť pamäte a tlačidlo na reset postupu.
    if (!$('#tab-offline').hidden) render();
  }

  // ---- QR služba pre hry ----
  let qrRun = 0; // zmení sa pri každom zavretí, staré skenovanie sa tým zruší
  let qrSession = null;
  let qrStream = null;
  let qrIsScan = false;
  const qrNote = (key) => { $('#qr-note').textContent = key ? t(key) : ''; };

  let camVideo = null; // video, do ktorého práve ide kamera (hra alebo lobby)
  function stopCamera() {
    if (qrStream) qrStream.getTracks().forEach((track) => track.stop());
    qrStream = null;
    if (!camVideo) return;
    camVideo.srcObject = null;
    camVideo.hidden = true;
  }

  function closeQr() {
    qrRun++;
    qrSession = null;
    stopCamera();
    $('#qr-box').hidden = true;
  }

  function openQr(msg) {
    closeQr();
    qrIsScan = msg.type === 'PA_QR_SCAN';
    qrSession = session;
    const area = $('#qr-text');
    $('#qr-title').textContent = qrIsScan ? t('qr.scanTitle') : String(msg.title || t('qr.title')).slice(0, 60);
    area.value = qrIsScan ? '' : String(msg.text ?? '');
    area.readOnly = !qrIsScan;
    $('#qr-action').textContent = t(qrIsScan ? 'qr.send' : 'qr.share');
    $('#qr-canvas').hidden = true;
    qrNote('');
    $('#qr-box').hidden = false;
    $('#qr-close').focus();
    if (qrIsScan) startScan(qrRun);
    else drawQr(area.value);
  }

  function drawQr(text, canvas = $('#qr-canvas'), qrNote = (key) => { $('#qr-note').textContent = key ? t(key) : ''; }) {
    if (!window.qrcode) return qrNote('qr.noLib');
    window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
    let qr = null;
    // Dlhšie texty sa zmestia iba s nižšou korekciou chýb (L).
    for (const level of ['M', 'L']) {
      try {
        const next = window.qrcode(0, level);
        next.addData(text);
        next.make();
        qr = next;
        break;
      } catch (err) {
        console.error(err);
      }
    }
    if (!text || !qr) return qrNote('qr.badText');
    const count = qr.getModuleCount();
    const cell = 6;
    canvas.width = canvas.height = (count + 8) * cell; // 4 moduly biely okraj
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) ctx.fillRect((col + 4) * cell, (row + 4) * cell, cell, cell);
      }
    }
    canvas.hidden = false;
  }

  async function startScan(run, video = $('#qr-video'), note = qrNote, onText = finishScan) {
    try {
      if (!window.jsQR) return note('qr.noLib');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      // Okno sa medzitým mohlo zavrieť.
      if (run !== qrRun) return stream.getTracks().forEach((track) => track.stop());
      qrStream = stream;
      camVideo = video;
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      note('qr.aim');
      scanFrame(run, document.createElement('canvas'), video, onText);
    } catch (err) {
      console.error(err);
      if (run !== qrRun) return;
      stopCamera();
      note('qr.noCamera');
    }
  }

  function scanFrame(run, canvas, video, onText) {
    if (run !== qrRun) return;
    if (video.videoWidth) {
      const scale = Math.min(1, 1000 / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const found = window.jsQR(image.data, image.width, image.height);
      if (found && found.data) {
        stopCamera();
        return onText(found.data);
      }
    }
    setTimeout(() => scanFrame(run, canvas, video, onText), 150);
  }

  // Výsledok dostane iba hra, ktorá o skenovanie požiadala.
  function finishScan(text) {
    if (!text || !qrSession || qrSession !== session) return;
    closeQr();
    $('#game-frame').contentWindow.postMessage({ type: 'PA_QR_RESULT', text }, '*');
  }

  async function shareQr() {
    const area = $('#qr-text');
    try {
      if (navigator.share) return await navigator.share({ title: $('#qr-title').textContent, text: area.value });
    } catch (err) {
      if (err.name === 'AbortError') return; // používateľ zdieľanie zrušil
      console.error(err);
    }
    try {
      await navigator.clipboard.writeText(area.value);
      qrNote('qr.copied');
    } catch (err) {
      console.error(err);
      area.select();
      qrNote('qr.copyFail');
    }
  }

  // Ukladanie z hry. Prijíma sa iba od práve otvoreného iframe a pod ID tejto hry.
  async function onGameMessage(event) {
    if (!session || event.source !== $('#game-frame').contentWindow) return;
    const type = event.data && event.data.type;
    if (type === 'PA_QR_SHOW' || type === 'PA_QR_SCAN') return openQr(event.data);
    if (type === 'PA_NET_SEND') return NET.send(event.data.payload);
    if (type !== 'PA_SAVE') return;
    const game = session;
    try {
      const text = JSON.stringify(event.data.data);
      if (text === undefined || text.length > CONFIG.MAX_SAVE_CHARS) return showStatus('msg.saveFail');
      game.data = JSON.parse(text);
      await DB.putSave(game.id, game.data);
    } catch (err) {
      console.error(err);
      showStatus('msg.saveFail');
    }
  }

  async function copyTemplate() {
    const code = SDK.template();
    try {
      await navigator.clipboard.writeText(code);
      showStatus('guide.copied');
    } catch (err) {
      console.error(err);
      // Záloha: šablóna sa zobrazí a označí na ručné skopírovanie.
      const box = $('#template-code');
      box.value = code;
      box.hidden = false;
      box.select();
      showStatus('guide.copyFail');
    }
  }

  // Vstavaná hra sa vygeneruje, online hra sa stiahne z databázy.
  const getHtml = async (game) => (game.build ? game.build() : (await API.getGame(game.remoteId)).html_code);

  async function playFromCatalog(game) {
    try {
      await play(game, await getHtml(game));
      countPlay(game);
    } catch (err) {
      console.error(err);
      showStatus('msg.apiError');
    }
  }

  async function loadCatalog() {
    try {
      online = (await API.listGames()).map((g) => ({
        id: `db-${g.id}`, remoteId: g.id, title: g.title, desc: g.description,
        author: g.author, catKey: `cat.${g.category}`, thumbnail: g.thumbnail, size: g.size_bytes,
        plays: g.plays || 0, likes: g.likes || 0, featured: g.featured === 1,
        ratingCount: g.rating_count || 0,
        rating: g.rating_count ? g.rating_sum / g.rating_count : 0
      }));
      await render();
      return true;
    } catch (err) {
      console.error(err);
      showStatus('msg.apiError');
      return false;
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
      const { id, remoteId, titleKey, title, desc, author, catKey, thumbnail } = game;
      await DB.saveGame({ id, remoteId, titleKey, title, desc, author, catKey, thumbnail, html });
      outdated.delete(id);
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

  async function removeAll() {
    if (!confirm(t('offline.confirmDeleteAll'))) return;
    try {
      await DB.clearGames();
      outdated.clear();
      showStatus('msg.allDeleted');
      await render();
    } catch (err) {
      console.error(err);
      showStatus('msg.dbError');
    }
  }

  // Vymaže iba uložený postup (PA_SAVE), hra zostane uložená.
  async function resetSave(game) {
    if (!confirm(t('offline.confirmReset'))) return;
    try {
      await DB.deleteSave(game.id);
      showStatus('msg.saveReset');
      await render();
    } catch (err) {
      console.error(err);
      showStatus('msg.dbError');
    }
  }

  // Zapamätané ID hier: jeden prehliadač nahlási aj lajkne hru iba raz.
  const REPORTED_KEY = 'pocket-arcade-reported';
  const LIKED_KEY = 'pocket-arcade-liked';
  function getIds(key) {
    try {
      const list = JSON.parse(localStorage.getItem(key));
      return Array.isArray(list) ? list : [];
    } catch (err) {
      console.error(err);
      return [];
    }
  }

  function addId(key, id) {
    try {
      localStorage.setItem(key, JSON.stringify([...getIds(key), id]));
    } catch (err) {
      console.error(err);
    }
  }

  async function report(game, btn) {
    if (!confirm(t('game.confirmReport'))) return;
    btn.disabled = true;
    try {
      const result = await API.reportGame(game.remoteId);
      addId(REPORTED_KEY, game.id);
      if (result.status === 'hidden') await loadCatalog();
      showStatus('msg.reported');
    } catch (err) {
      console.error(err);
      btn.disabled = false;
      showStatus('msg.reportFail');
    }
  }

  function flagButton(game) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn flag';
    b.textContent = '⚑';
    b.title = t('game.report');
    b.setAttribute('aria-label', t('game.report'));
    b.disabled = getIds(REPORTED_KEY).includes(game.id);
    b.addEventListener('click', () => report(game, b));
    return b;
  }

  // Počítadlo hraní: offline alebo pri chybe sa potichu preskočí, hru to nezdrží.
  async function countPlay(game) {
    if (!game.remoteId) return;
    try {
      const { plays } = await API.playGame(game.remoteId);
      const found = online.find((g) => g.id === game.id);
      if (found) {
        found.plays = plays;
        renderCatalog();
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function like(game, btn) {
    btn.disabled = true;
    try {
      const { likes, duplicate } = await API.likeGame(game.remoteId);
      game.likes = likes;
      addId(LIKED_KEY, game.id);
      btn.textContent = `♥ ${likes}`;
      if (duplicate) showStatus('msg.alreadyLiked');
    } catch (err) {
      console.error(err);
      btn.disabled = false;
      showStatus('msg.likeFail');
    }
  }

  function statsRow(game) {
    const row = textEl('div', 'stats', '');
    const plays = textEl('span', '', `▶ ${game.plays}`);
    plays.title = t('game.plays');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn like';
    btn.textContent = `♥ ${game.likes}`;
    btn.title = t('game.like');
    btn.setAttribute('aria-label', `${t('game.like')} (${game.likes})`);
    btn.disabled = getIds(LIKED_KEY).includes(game.id);
    btn.addEventListener('click', () => like(game, btn));
    row.append(plays, btn);
    return row;
  }

  // Jeden prehliadač hodnotí každú hru iba raz. Po hlasovaní hviezdičky nahradí štítok.
  const RATED_KEY = 'pocket-arcade-rated';
  function ratingRow(game) {
    const row = textEl('div', 'rating', '');
    const average = textEl('span', '', '');
    const show = () => {
      average.textContent = game.ratingCount ? `★ ${game.rating.toFixed(1)} (${game.ratingCount})` : t('rating.none');
    };
    show();
    const ratedBadge = () => textEl('span', 'badge ok', `✓ ${t('rating.done')}`);
    if (getIds(RATED_KEY).includes(game.id)) {
      row.append(average, ratedBadge());
      return row;
    }
    const stars = textEl('span', 'stars', '');
    for (let n = 1; n <= 5; n++) {
      const star = document.createElement('button');
      star.type = 'button';
      star.textContent = '☆';
      star.title = `${t('rating.rate')}: ${n}`;
      star.setAttribute('aria-label', star.title);
      star.addEventListener('click', async () => {
        const all = [...stars.children];
        all.forEach((b) => { b.disabled = true; });
        try {
          const result = await API.rateGame(game.remoteId, n);
          addId(RATED_KEY, game.id);
          game.ratingCount = result.rating_count;
          game.rating = result.rating_count ? result.rating_sum / result.rating_count : 0;
          stars.replaceWith(ratedBadge());
          show();
          showStatus(result.duplicate ? 'msg.alreadyRated' : 'msg.rated');
        } catch (err) {
          console.error(err);
          all.forEach((b) => { b.disabled = false; });
          showStatus('msg.rateFail', err.message); // kód chyby zo servera pomáha pri diagnostike
        }
      });
      stars.append(star);
    }
    row.append(average, stars);
    return row;
  }

  // Celá obrazovka pre celý modál, aby lišta so zatvorením zostala dostupná.
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await $('#modal').requestFullscreen();
    } catch (err) {
      console.error(err);
      showStatus('msg.fullscreenFail');
    }
  }

  // Porovnanie bez ohľadu na veľké písmená a diakritiku.
  const fold = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function filteredGames() {
    const query = fold($('#f-search').value.trim());
    const category = $('#f-category').value;
    const sort = $('#f-sort').value;
    const value = (g) => {
      if (sort === 'featured') return g.featured ? 1 : 0;
      if (sort === 'newest') return g.remoteId || 0;
      return g[sort] || 0;
    };
    return [...DEMOS, ...online]
      .filter((g) => category === 'all' || g.catKey === `cat.${category}`)
      .filter((g) => fold(g.title || t(g.titleKey)).includes(query) || fold(g.author).includes(query))
      .sort((a, b) => value(b) - value(a) || (b.remoteId || 0) - (a.remoteId || 0));
  }

  function renderCatalog() {
    const cards = filteredGames().map((game) => {
      const have = savedIds.has(game.id);
      const dl = button(have ? 'game.downloaded' : 'game.download', '', () => save(game, 'msg.saved'));
      dl.disabled = have;
      const el = card(game, [button('game.play', 'primary', () => playFromCatalog(game)), dl], have);
      // Nahlásiť a lajkovať sa dajú iba online hry, vstavané ukážky nie sú v databáze.
      if (game.remoteId) {
        el.querySelector('.cat').append(flagButton(game));
        el.querySelector('.card-actions').before(statsRow(game), ratingRow(game));
      }
      return el;
    });
    $('#catalog-list').replaceChildren(...(cards.length ? cards : [textEl('p', '', t('filter.empty'))]));
  }

  async function render() {
    let saved = [];
    let saves = [];
    try {
      [saved, saves] = await Promise.all([DB.getAllGames(), DB.getAllSaves()]);
    } catch (err) {
      console.error(err);
      showStatus('msg.dbError');
    }
    savedIds = new Set(saved.map((g) => g.id));
    renderCatalog();

    const saveBytes = new Map(saves.map((s) => [s.id, bytesOf(JSON.stringify(s.data))]));
    const gameBytes = (g) => bytesOf(g.html) + bytesOf(g.thumbnail);
    const total = saved.reduce((sum, g) => sum + gameBytes(g), 0) + [...saveBytes.values()].reduce((sum, n) => sum + n, 0);
    $('#mem-total').textContent = `${t('offline.total')}: ${formatBytes(total)}`;
    $('#btn-delete-all').disabled = !saved.length;

    const offline = saved.map((game) => {
      // Aktualizácia berie aj nový názov, popis a kategóriu z katalógu.
      const latest = DEMOS.find((d) => d.id === game.id) || online.find((o) => o.id === game.id) || (game.remoteId ? game : null);
      const update = button('game.update', '', () => save(latest, 'msg.gameUpdated'));
      update.disabled = !latest;
      const reset = button('offline.resetSave', '', () => resetSave(game));
      reset.disabled = !saveBytes.has(game.id);
      const el = card(game, [
        button('game.play', 'primary', async () => {
          await play(game, game.html);
          countPlay(game);
        }),
        update,
        reset,
        button('game.delete', 'danger', () => remove(game))
      ], true);
      el.querySelector('.cat').before(textEl('p', 'cat', `${t('offline.size')}: ${formatBytes(gameBytes(game) + (saveBytes.get(game.id) || 0))}`));
      if (outdated.has(game.id)) el.querySelector('.badge.ok').textContent = t('badge.update');
      return el;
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
    if (name === 'upload') loadTurnstile();
    if (name === 'offline') render();
  }

  // ---- Správca offline pamäte ----
  let outdated = new Set();
  const bytesOf = (text) => new Blob([text || '']).size;
  const formatBytes = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)} MB` : `${(n / 1e3).toFixed(1)} KB`);

  // Porovnáva veľkosť kódu a údaje s katalógom, hry sa pri tom nesťahujú.
  async function checkUpdates() {
    if (!(await loadCatalog())) return;
    try {
      const saved = await DB.getAllGames();
      outdated = new Set(saved.filter((g) => {
        const latest = online.find((o) => o.id === g.id);
        return latest && (bytesOf(g.html) !== latest.size || g.title !== latest.title || g.desc !== latest.desc
          || g.catKey !== latest.catKey || (g.thumbnail || '') !== (latest.thumbnail || ''));
      }).map((g) => g.id));
      await render();
      showStatus(outdated.size ? 'offline.updates' : 'offline.upToDate', outdated.size || '');
    } catch (err) {
      console.error(err);
      showStatus('msg.dbError');
    }
  }

  async function exportPack() {
    try {
      const [games, saves] = await Promise.all([DB.getAllGames(), DB.getAllSaves()]);
      const pack = { app: 'pocket-arcade', version: 1, games, saves: saves.filter((s) => !s.id.startsWith('test-')) };
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(pack)], { type: 'application/json' }));
      link.download = 'pocket-arcade-backup.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      showStatus('msg.exported');
    } catch (err) {
      console.error(err);
      showStatus('msg.dbError');
    }
  }

  // Balíček je cudzí vstup: prijmú sa iba známe polia a platné ID. Hry bežia v rovnakom sandboxe.
  async function importPack(event) {
    const input = event.target;
    const file = input.files[0];
    input.value = '';
    if (!file || !confirm(t('offline.confirmImport'))) return;
    let pack;
    try {
      pack = JSON.parse(await file.text());
    } catch (err) {
      console.error(err);
    }
    if (!pack || pack.app !== 'pocket-arcade' || !Array.isArray(pack.games) || !Array.isArray(pack.saves)) return showStatus('msg.badPack');
    const validId = (id) => typeof id === 'string' && /^(db-\d+|demo-[a-z]+)$/.test(id);
    const str = (v) => (typeof v === 'string' ? v : undefined);
    try {
      for (const g of pack.games) {
        if (!g || !validId(g.id) || typeof g.html !== 'string' || bytesOf(g.html) > CONFIG.MAX_GAME_BYTES) continue;
        await DB.saveGame({
          id: g.id, remoteId: Number.isInteger(g.remoteId) ? g.remoteId : undefined,
          titleKey: str(g.titleKey), title: str(g.title), desc: str(g.desc), author: str(g.author),
          catKey: str(g.catKey), thumbnail: str(g.thumbnail), html: g.html
        });
      }
      for (const s of pack.saves) {
        if (!s || !validId(s.id)) continue;
        const text = JSON.stringify(s.data);
        if (text !== undefined && text.length <= CONFIG.MAX_SAVE_CHARS) await DB.putSave(s.id, s.data);
      }
      await render();
      showStatus('msg.imported');
    } catch (err) {
      console.error(err);
      showStatus('msg.dbError');
    }
  }

  // ---- Pixelová ikona 16×8 ----
  // mpix:128 znakov 0–6 (po riadkoch, 0 = pozadie). Staršie 8×8 ikony (pixel:) sa stále vykreslia.
  const ICON_PATTERN = /^pixel:(#[0-9a-f]{6}):([01]{64})$/;
  const MULTI_PATTERN = /^mpix:([0-6]{128})$/;
  const ICON_COLORS = ['#ff5a36', '#ffcd3c', '#7ddc5a', '#5aa9ff', '#c77dff', '#f2f2f5'];
  let iconColor = 1; // index farby 1–6
  let iconPixels = Array(128).fill(0);

  function iconSvg(value) {
    const multi = MULTI_PATTERN.exec(value || '');
    if (multi) {
      const paths = ICON_COLORS.map((color, c) => {
        const d = [...multi[1]].map((v, i) => (Number(v) === c + 1 ? `M${i % 16} ${Math.floor(i / 16)}h1v1h-1z` : '')).join('');
        return d ? `<path fill="${color}" d="${d}"/>` : '';
      }).join('');
      return `<svg viewBox="0 0 16 8" shape-rendering="crispEdges">${paths}</svg>`;
    }
    const match = ICON_PATTERN.exec(value || '');
    if (!match) return null;
    const [, color, bits] = match;
    const path = [...bits].map((bit, i) => (bit === '1' ? `M${i % 8} ${Math.floor(i / 8)}h1v1h-1z` : '')).join('');
    return `<svg viewBox="-1 -1 10 10" shape-rendering="crispEdges"><path fill="${color}" d="${path}"/></svg>`;
  }

  const iconValue = () => (iconPixels.some(Boolean) ? `mpix:${iconPixels.join('')}` : null);

  function paintIcon() {
    [...$('#px-grid').children].forEach((cell, i) => {
      cell.style.background = iconPixels[i] ? ICON_COLORS[iconPixels[i] - 1] : '';
      cell.setAttribute('aria-pressed', String(iconPixels[i] > 0));
    });
    [...$('#px-colors').children].forEach((b) => b.setAttribute('aria-pressed', String(Number(b.value) === iconColor)));
  }

  function clearIcon() {
    iconPixels = Array(128).fill(0);
    paintIcon();
  }

  // Zrkadlovo súmerné dvojfarebné ikony.
  function randomIcon() {
    const pick = () => 1 + Math.floor(Math.random() * ICON_COLORS.length);
    const main = pick();
    const second = pick();
    const half = Array.from({ length: 64 }, () => (Math.random() < 0.55 ? 0 : Math.random() < 0.7 ? main : second));
    iconPixels = Array.from({ length: 128 }, (_, i) => half[Math.floor(i / 16) * 8 + Math.min(i % 16, 15 - (i % 16))]);
    iconColor = main;
    paintIcon();
  }

  function initIconEditor() {
    ICON_COLORS.forEach((color, i) => {
      const swatch = document.createElement('button');
      swatch.type = 'button';
      swatch.className = 'swatch';
      swatch.value = i + 1;
      swatch.style.background = color;
      swatch.setAttribute('aria-label', `${t('icon.color')} ${i + 1}`);
      swatch.addEventListener('click', () => {
        iconColor = i + 1;
        paintIcon();
      });
      $('#px-colors').append(swatch);
    });
    iconPixels.forEach((_, i) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.setAttribute('aria-label', `${t('icon.pixel')} ${Math.floor(i / 16) + 1}:${(i % 16) + 1}`);
      // Klik rovnakou farbou políčko vymaže, inou ho prefarbí.
      cell.addEventListener('click', () => {
        iconPixels[i] = iconPixels[i] === iconColor ? 0 : iconColor;
        paintIcon();
      });
      $('#px-grid').append(cell);
    });
    $('#px-random').addEventListener('click', randomIcon);
    $('#px-clear').addEventListener('click', clearIcon);
    paintIcon();
  }

  // Turnstile sa načíta až v záložke Nahrať, takže offline nič neblokuje.
  let turnstileWidget = null;
  let turnstileLoading = false;

  function renderTurnstile() {
    if (turnstileWidget !== null || !window.turnstile) return;
    turnstileWidget = window.turnstile.render('#turnstile-box', {
      sitekey: CONFIG.TURNSTILE_SITE_KEY,
      theme: document.documentElement.dataset.theme,
      size: window.innerWidth < 380 ? 'compact' : 'normal'
    });
  }

  function loadTurnstile() {
    if (window.turnstile) return renderTurnstile();
    if (turnstileLoading) return;
    if (!navigator.onLine) {
      $('#turnstile-note').hidden = false;
      return;
    }
    turnstileLoading = true;
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => {
      turnstileLoading = false;
      $('#turnstile-note').hidden = true;
      renderTurnstile();
    };
    script.onerror = () => {
      turnstileLoading = false;
      script.remove();
      $('#turnstile-note').hidden = false;
    };
    document.head.append(script);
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
    const token = turnstileWidget !== null ? window.turnstile.getResponse(turnstileWidget) : '';
    if (!token) {
      loadTurnstile();
      return showStatus('upload.captcha');
    }
    const submit = form.querySelector('button.primary');
    submit.disabled = true;
    let sent = false;
    try {
      const html = picked ? await picked.text() : code.value;
      if (!html.trim()) return showStatus('upload.noCode');
      if (new Blob([html]).size > CONFIG.MAX_GAME_BYTES) return showStatus('upload.tooBig');
      showStatus('upload.sending');
      sent = true;
      await API.uploadGame({
        title: title.value.trim(), description: description.value.trim(),
        category: category.value, author: author.value.trim(), html_code: html,
        thumbnail: iconValue(), turnstile_token: token
      });
      form.reset();
      clearIcon();
      showTab('catalog');
      await loadCatalog();
      showStatus('upload.done');
    } catch (err) {
      console.error(err);
      const messages = { too_big: 'upload.tooBig', blocked: 'upload.blocked', captcha: 'upload.captcha' };
      showStatus(messages[err.message] || 'upload.fail', err.detail);
    } finally {
      submit.disabled = false;
      // Token platí iba raz, po odoslaní treba nový.
      if (sent) window.turnstile.reset(turnstileWidget);
    }
  }

  // ---- Správa obsahu (Admin) ----
  let adminKey = ''; // drží sa iba v pamäti, po obnovení stránky treba zadať znova
  let logoClicks = 0;
  let logoTimer;

  function revealAdmin() {
    $('#tab-btn-admin').hidden = false;
  }

  function onLogoClick() {
    clearTimeout(logoTimer);
    logoTimer = setTimeout(() => { logoClicks = 0; }, 1500);
    if (++logoClicks >= 5) {
      logoClicks = 0;
      revealAdmin();
    }
  }

  function adminError(err) {
    console.error(err);
    if (!['unauthorized', 'locked'].includes(err.message)) return showStatus('admin.fail');
    adminKey = '';
    $('#admin-form').hidden = false;
    $('#admin-panel').hidden = true;
    $('#admin-fb-wrap').hidden = true;
    $('#admin-list').replaceChildren();
    $('#admin-feedback').replaceChildren();
    showStatus(err.message === 'locked' ? 'admin.locked' : 'admin.badKey');
  }

  function feedbackCard(item) {
    const done = item.status === 'done';
    const el = textEl('article', done ? 'card saved' : 'card', '');
    const keys = { game_bug: 'fb.bugGame', translation: 'fb.bugText', design: 'fb.design', idea: 'fb.idea' };
    const actions = textEl('div', 'card-actions', '');
    if (!done) actions.append(button('fb.resolve', 'primary', () => adminAction(() => API.adminResolveFeedback(adminKey, item.id))));
    actions.append(button('game.delete', 'danger', () => {
      if (confirm(t('fb.confirmDelete'))) adminAction(() => API.adminDeleteFeedback(adminKey, item.id));
    }));
    el.append(
      textEl('p', 'cat', `${t(keys[item.category] || 'fb.other')} · ${item.created_at}${done ? ` · ${t('fb.resolved')}` : ''}`),
      textEl('p', 'feedback-text', item.message),
      actions
    );
    return el;
  }

  async function loadFeedback() {
    try {
      const items = await API.adminFeedback(adminKey);
      $('#admin-feedback').replaceChildren(...(items.length ? items.map(feedbackCard) : [textEl('p', '', t('fb.empty'))]));
      $('#admin-fb-wrap').hidden = false;
    } catch (err) {
      adminError(err);
    }
  }

  async function sendFeedback(event) {
    event.preventDefault();
    const form = event.target;
    const { category, message } = form.elements;
    const text = message.value.trim();
    if (!text) return;
    const submit = form.querySelector('button.primary');
    submit.disabled = true;
    $('#fb-note').textContent = '';
    try {
      await API.sendFeedback(category.value, text);
      form.reset();
      $('#fb-dialog').close();
      showStatus('fb.sent');
    } catch (err) {
      console.error(err);
      $('#fb-note').textContent = t(err.message === 'daily_limit' ? 'fb.limit' : 'fb.fail');
    } finally {
      submit.disabled = false;
    }
  }

  async function testGame(game) {
    try {
      const { html_code: html } = await API.adminGetGame(adminKey, game.id);
      // Vlastné ID, aby test neprepísal uložený postup hráča.
      await play({ id: `test-${game.id}`, title: game.title }, html);
    } catch (err) {
      adminError(err);
    }
  }

  function editGame(game, el) {
    const form = textEl('form', 'card', '');
    const field = (value, max, key) => {
      const input = document.createElement('input');
      input.value = value;
      input.maxLength = max;
      input.required = true;
      input.setAttribute('aria-label', t(key));
      return input;
    };
    const title = field(game.title, 40, 'upload.name');
    const description = field(game.description, 160, 'upload.desc');
    const category = $('#upload-form select').cloneNode(true);
    category.value = game.category;
    category.setAttribute('aria-label', t('upload.category'));
    const submit = button('admin.save', 'primary', () => {});
    submit.type = 'submit';
    const actions = textEl('div', 'card-actions', '');
    actions.append(submit, button('admin.cancel', '', () => form.replaceWith(el)));
    form.append(title, description, category, actions);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      adminAction(() => API.adminEdit(adminKey, game.id, {
        title: title.value, description: description.value, category: category.value
      }));
    });
    el.replaceWith(form);
    title.focus();
  }

  function adminCard(game) {
    const isHidden = game.status !== 'active';
    const el = textEl('article', isHidden ? 'card off' : 'card', '');
    const actions = textEl('div', 'card-actions', '');
    actions.append(
      button('admin.test', '', () => testGame(game)),
      button(game.featured === 1 ? 'admin.unfeature' : 'admin.feature', '', () =>
        adminAction(() => API.adminSetFeatured(adminKey, game.id, game.featured === 1 ? 0 : 1))),
      button('admin.edit', '', () => editGame(game, el)),
      button(isHidden ? 'admin.restore' : 'admin.hide', 'primary', () =>
        adminAction(() => API.adminSetStatus(adminKey, game.id, isHidden ? 'active' : 'hidden'))),
      button('admin.delete', 'danger', () => {
        if (confirm(`${t('admin.confirmDelete')} ${game.title}`)) {
          adminAction(() => API.adminDelete(adminKey, game.id));
        }
      })
    );
    el.append(
      textEl('h2', '', game.title),
      textEl('p', 'desc', game.description),
      textEl('p', 'cat', `#${game.id} · ${game.author} · ${t(isHidden ? 'admin.hidden' : 'admin.active')} · ${t('admin.reports')}: ${game.reports}`),
      actions
    );
    return el;
  }

  let adminGames = [];
  const DB_LIMIT_MB = 500;
  const ADMIN_FILTERS = {
    all: () => true,
    active: (g) => g.status === 'active',
    hidden: (g) => g.status !== 'active',
    reported: (g) => g.reports > 0
  };

  function renderAdmin() {
    const mb = (adminGames.reduce((sum, g) => sum + g.size_bytes, 0) / 1e6).toFixed(2);
    $('#admin-stats').replaceChildren(...[
      ['admin.total', adminGames.length],
      ['admin.hiddenCount', adminGames.filter(ADMIN_FILTERS.hidden).length],
      ['admin.size', `${mb} / ${DB_LIMIT_MB} MB`]
    ].map(([key, value]) => textEl('p', '', `${t(key)}: ${value}`)));
    const games = adminGames.filter(ADMIN_FILTERS[$('#admin-filter').value]);
    const empty = adminGames.length ? 'filter.empty' : 'admin.empty';
    $('#admin-list').replaceChildren(...(games.length ? games.map(adminCard) : [textEl('p', '', t(empty))]));
  }

  async function loadAdmin() {
    adminGames = await API.adminList(adminKey);
    $('#admin-form').hidden = true;
    $('#admin-panel').hidden = false;
    renderAdmin();
    await loadFeedback();
  }

  async function adminAction(action) {
    const buttons = document.querySelectorAll('#admin-list button, #admin-feedback button');
    buttons.forEach((b) => { b.disabled = true; });
    try {
      await action();
      await loadAdmin();
      await loadCatalog();
      showStatus('admin.done');
    } catch (err) {
      adminError(err);
    } finally {
      buttons.forEach((b) => { b.disabled = false; });
    }
  }

  async function submitAdmin(event) {
    event.preventDefault();
    const form = event.target;
    const submit = form.querySelector('button');
    adminKey = form.elements.key.value;
    submit.disabled = true;
    try {
      await loadAdmin();
      form.reset();
    } catch (err) {
      adminError(err);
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
  initIconEditor();
  NET.init({
    draw: drawQr,
    scan: (video, note, onText) => { stopCamera(); startScan(++qrRun, video, note, onText); },
    stop: () => { qrRun++; stopCamera(); }
  }, (payload) => {
    if (session) $('#game-frame').contentWindow.postMessage({ type: 'PA_NET_MSG', payload }, '*');
  });
  $('#btn-feedback').addEventListener('click', () => {
    $('#fb-note').textContent = '';
    $('#fb-dialog').showModal();
  });
  $('#fb-close').addEventListener('click', () => $('#fb-dialog').close());
  $('#fb-form').addEventListener('submit', sendFeedback);
  $('#app-version').textContent = `${t('app.title')} · ${CONFIG.VERSION}`;
  $('#btn-delete-all').addEventListener('click', removeAll);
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
  $('#btn-full').hidden = !document.fullscreenEnabled;
  $('#btn-full').addEventListener('click', toggleFullscreen);
  window.addEventListener('message', onGameMessage);
  $('#btn-template').addEventListener('click', copyTemplate);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || $('#modal').hidden) return;
    if ($('#qr-box').hidden) closeGame();
    else closeQr();
  });
  $('#qr-close').addEventListener('click', closeQr);
  $('#qr-action').addEventListener('click', () => {
    if (qrIsScan) finishScan($('#qr-text').value.trim());
    else shareQr();
  });
  // Kamera nesmie bežať, keď je aplikácia na pozadí.
  document.addEventListener('visibilitychange', () => { if (document.hidden && qrStream) closeQr(); });
  $('#upload-form').addEventListener('submit', submitUpload);
  $('#admin-form').addEventListener('submit', submitAdmin);
  $('#f-search').addEventListener('input', renderCatalog);
  $('#f-category').addEventListener('change', renderCatalog);
  $('#f-sort').addEventListener('change', renderCatalog);
  $('#admin-filter').addEventListener('change', renderAdmin);
  $('.top h1').addEventListener('click', onLogoClick);
  if (new URLSearchParams(location.search).get('admin') === '1') revealAdmin();
  window.addEventListener('online', () => { if (!$('#tab-upload').hidden) loadTurnstile(); });
  $('#btn-update').addEventListener('click', forceUpdate);
  $('#btn-check').addEventListener('click', checkUpdates);
  $('#btn-export').addEventListener('click', exportPack);
  $('#btn-import').addEventListener('click', () => $('#import-file').click());
  $('#import-file').addEventListener('change', importPack);
  window.addEventListener('online', loadCatalog);
  render().then(loadCatalog);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.error(err));
  }
})();
