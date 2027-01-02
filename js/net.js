// Multiplayer lobby: WebRTC hviezda (hostiteľ preposiela správy), signalizácia cez QR kódy.
const NET = (() => {
  const $ = (sel) => document.querySelector(sel);
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
  const MAX_CHARS = 16000;
  const peers = new Set(); // otvorené spojenia
  let role = 'offline';
  let pending = null; // spojenie, ktoré sa práve páruje
  let qr; // { draw, scan, stop } z app.js
  let deliver; // odovzdá správu otvorenej hre

  const note = (key) => { $('#net-note').textContent = key ? t(key) : ''; };

  function update(noteKey) {
    $('#btn-lobby').classList.toggle('on', peers.size > 0);
    $('#net-state').textContent = `${t('net.players')}: ${peers.size ? peers.size + 1 : 0}`;
    $('#net-host').hidden = role === 'client' && peers.size > 0;
    $('#net-join').hidden = peers.size > 0;
    $('#net-leave').hidden = !peers.size;
    if (noteKey) note(noteKey);
  }

  // Upratanie párovacej časti okna.
  function step() {
    qr.stop();
    ['#net-canvas', '#net-video', '#net-text', '#net-next'].forEach((sel) => { $(sel).hidden = true; });
    $('#net-text').value = '';
    note('');
  }

  function next(key, onClick) {
    const btn = $('#net-next');
    btn.textContent = t(key);
    btn.onclick = onClick;
    btn.hidden = false;
  }

  function fail(err) {
    console.error(err);
    qr.stop();
    note('net.badCode');
  }

  function dropPending() {
    if (pending) pending.pc.close();
    pending = null;
  }

  function drop(link) {
    link.pc.close();
    if (pending === link) return note('net.lost');
    if (!peers.delete(link)) return;
    if (!peers.size && role === 'client') role = 'offline';
    update('net.lost');
  }

  function connection() {
    const link = { pc: new RTCPeerConnection(ICE), channel: null };
    link.pc.onconnectionstatechange = () => {
      if (link.pc.connectionState === 'failed') drop(link);
    };
    return link;
  }

  function transmit(link, text) {
    if (link.channel.readyState === 'open') link.channel.send(text);
  }

  function bind(link, channel) {
    link.channel = channel;
    channel.onopen = () => {
      peers.add(link);
      if (pending === link) {
        pending = null;
        step();
      }
      update('net.connected');
    };
    channel.onclose = () => drop(link);
    channel.onmessage = (e) => {
      if (typeof e.data !== 'string' || e.data.length > MAX_CHARS) return;
      try {
        const payload = JSON.parse(e.data);
        if (role === 'host') peers.forEach((p) => { if (p !== link) transmit(p, e.data); });
        deliver(payload);
      } catch (err) {
        console.error(err);
      }
    };
  }

  // Bez internetu STUN neodpovie, preto sa na ICE kandidátov čaká najviac 3 s.
  const gathered = (pc) => new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') return resolve();
    const timer = setTimeout(resolve, 3000);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState !== 'complete') return;
      clearTimeout(timer);
      resolve();
    });
  });

  // Vytvorí offer alebo answer (podľa stavu spojenia) a ukáže ho ako QR kód.
  async function publish(link) {
    await link.pc.setLocalDescription();
    await gathered(link.pc);
    if (pending !== link) return false;
    const area = $('#net-text');
    area.value = JSON.stringify(link.pc.localDescription);
    area.readOnly = true;
    area.hidden = false;
    qr.draw(area.value, $('#net-canvas'), note);
    return true;
  }

  // Čaká na kód druhého hráča z kamery alebo vložený ručne.
  function read(type, use) {
    step();
    const area = $('#net-text');
    area.readOnly = false;
    area.hidden = false;
    let done = false;
    const accept = async (text) => {
      if (done) return;
      done = true;
      try {
        const desc = JSON.parse(text);
        if (desc.type !== type) throw new Error('type');
        await use(desc);
      } catch (err) {
        done = false;
        fail(err);
      }
    };
    // Prázdne pole znova zapne kameru (napr. po zlom kóde alebo návrate do appky).
    next('net.usePaste', () => (area.value.trim() ? accept(area.value.trim()) : qr.scan($('#net-video'), note, accept)));
    qr.scan($('#net-video'), note, accept);
  }

  async function host() {
    step();
    dropPending();
    role = 'host';
    update();
    try {
      const link = pending = connection();
      bind(link, link.pc.createDataChannel('pa'));
      if (!(await publish(link))) return;
      note('net.showOffer');
      next('net.scanAnswer', () => read('answer', async (desc) => {
        await link.pc.setRemoteDescription(desc);
        step();
        note('net.wait');
      }));
    } catch (err) {
      fail(err);
    }
  }

  function join() {
    dropPending();
    read('offer', async (desc) => {
      const link = pending = connection();
      role = 'client';
      link.pc.ondatachannel = (e) => bind(link, e.channel);
      await link.pc.setRemoteDescription(desc);
      update();
      step();
      if (await publish(link)) note('net.showAnswer');
    });
  }

  function leave() {
    const open = [...peers];
    peers.clear();
    open.forEach((link) => link.pc.close());
    dropPending();
    role = 'offline';
    step();
    update();
  }

  function send(payload) {
    try {
      const text = JSON.stringify(payload);
      if (text === undefined || text.length > MAX_CHARS) return;
      peers.forEach((link) => transmit(link, text));
    } catch (err) {
      console.error(err);
    }
  }

  function init(qrTools, onMessage) {
    qr = qrTools;
    deliver = onMessage;
    $('#btn-lobby').addEventListener('click', () => {
      update();
      $('#net-dialog').showModal();
    });
    $('#net-host').addEventListener('click', host);
    $('#net-join').addEventListener('click', join);
    $('#net-leave').addEventListener('click', leave);
    $('#net-close').addEventListener('click', () => $('#net-dialog').close());
    // Zatvorenie okna vypne kameru, spojenie ostáva.
    $('#net-dialog').addEventListener('close', () => qr.stop());
  }

  return { init, send, role: () => (peers.size ? role : 'offline') };
})();
