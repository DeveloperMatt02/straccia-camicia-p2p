// Collegamento alla stanza. Le stanze vivono sul server (Cloudflare, oppure
// Vite in sviluppo): ogni telefono apre un WebSocket verso /ws/CODICE e la
// stanza sul server fa da arbitro. Se la linea cade, ci si ricollega da soli
// e si riprende lo stesso posto. Espone a tutti la stessa interfaccia:
// session.send(msg) e onMessage(msg).
import { Room } from './room.js';
import { SERVER_URL } from './config.js';
import { App } from '@capacitor/app';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export function randomCode(n = 4) {
  let s = '';
  for (let i = 0; i < n; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}
export function normalizeCode(s) {
  return String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
}
function randomId() {
  return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
}
// Un id per scheda: ricaricando la pagina si rientra nello stesso posto.
export function myCid() {
  try {
    let id = sessionStorage.getItem('sc-cid');
    if (!id) { id = randomId(); sessionStorage.setItem('sc-cid', id); }
    return id;
  } catch { return randomId(); }
}


// Errori come codici: l'interfaccia li traduce nella lingua di chi gioca.
const KNOWN = ['peer-unavailable', 'network', 'full'];
export function errorCode(type) { return KNOWN.includes(type) ? type : 'generic'; }
function netError(type) { const e = new Error(errorCode(type)); e.code = errorCode(type); return e; }

/**
 * Indirizzo WebSocket della stanza: SERVER_URL se impostato (app nativa, server
 * separato), altrimenti lo stesso sito che serve il gioco. http(s) diventa ws(s);
 * un indirizzo senza schema è sicuro (wss).
 */
export function roomUrl(code, params, loc = globalThis.location, server = SERVER_URL) {
  let base = server || `${loc.protocol === 'https:' ? 'wss:' : 'ws:'}//${loc.host}`;
  if (base.startsWith('http://')) base = 'ws://' + base.slice(7);
  else if (base.startsWith('https://')) base = 'wss://' + base.slice(8);
  else if (!/^wss?:\/\//.test(base)) base = 'wss://' + base;
  return `${base.replace(/\/$/, '')}/ws/${code}?${new URLSearchParams(params)}`;
}

/** Codice stanza da un link d'invito: …/?stanza=KMRT oppure …/KMRT. '' se non c'è. */
export function inviteCode(url) {
  let u; try { u = new URL(url); } catch { return ''; }
  const fromQuery = normalizeCode(u.searchParams.get('stanza'));
  if (fromQuery.length === 4) return fromQuery;
  const m = u.pathname.match(/^\/([A-Za-z]{4})\/?$/);
  return m ? m[1].toUpperCase() : '';
}

// App nativa aperta da un link d'invito (App Links): all'avvio e ad app già aperta.
export function onInviteLink(fn) {
  if (!globalThis.Capacitor?.isNativePlatform?.()) return;
  const got = (url) => { const code = inviteCode(url); if (code) fn(code); };
  Promise.resolve(App.getLaunchUrl()).then(r => r?.url && got(r.url)).catch(() => {});
  Promise.resolve(App.addListener('appUrlOpen', e => got(e?.url))).catch(() => {});
}

// Ritorno in primo piano dell'app nativa (su browser non fa nulla: c'è visibilitychange).
// Un solo listener Capacitor, a cui si agganciano più funzioni (rete, schermo acceso...).
const resumeFns = new Set();
let resumeHandle = null;
export function onAppResume(fn) {
  if (!globalThis.Capacitor?.isNativePlatform?.()) return () => {};
  resumeFns.add(fn);
  if (!resumeHandle) {
    resumeHandle = Promise.resolve(App.addListener('appStateChange', (state) => {
      if (state?.isActive === true) for (const f of [...resumeFns]) try { f(); } catch {}
    })).catch(() => {});
  }
  return () => resumeFns.delete(fn);
}

const SILENCE_MS = 7000;   // mandiamo un ping ogni 1,5 s: oltre 7 s di silenzio la linea è caduta
const STALE_ON_RESUME_MS = 4000; // il server risponde ogni 1,5 s: dopo il rientro, 4 s di silenzio = canale morto
const PING = JSON.stringify({ t: 'ping' }); // sul server risponde l'edge senza svegliare la stanza
const MAX_TRIES = 40;      // circa 2 minuti di tentativi, poi ci si arrende
export const retryDelay = (n) => Math.min(5000, 300 * 2 ** n);

/**
 * Apre o raggiunge una stanza. Restituisce la sessione quando la stanza ci ha
 * accolto (messaggio 'welcome'). create = true per aprirne una nuova.
 */
export function connectRoom({ code, name, avatar = '', create = false, onMessage, onStatus,
  WS = globalThis.WebSocket, timers = globalThis, doc = globalThis.document, loc = globalThis.location, now = () => Date.now() }) {
  return new Promise((resolve, reject) => {
    if (!WS) return reject(netError('network'));
    const cid = myCid();
    let ws = null, settled = false, closed = false, retrying = false, tries = 0;
    let retryTimer = null, lastHeard = now();

    const session = {
      code, cid, isHost: create,
      avatar, // aggiornato da chi gioca: va rimandato a ogni ricollegamento
      send: (m) => { if (ws && ws.readyState === 1) try { ws.send(JSON.stringify(m)); } catch {} },
      close() {
        if (closed) return;
        session.send({ t: 'leave' });
        finish();
        const s = ws; ws = null;
        timers.setTimeout(() => { try { s?.close(); } catch {} }, 150);
      },
      // per i test: simula la caduta della linea
      _drop() { const s = ws; if (s) { try { s.close(); } catch {} lost(s); } },
    };

    function finish() {
      closed = true;
      timers.clearInterval(watch); timers.clearTimeout(retryTimer);
      doc?.removeEventListener?.('visibilitychange', onVisible);
      offResume();
    }

    function open() {
      // La stanza si crea solo al primo collegamento; i ricollegamenti la raggiungono.
      const s = new WS(roomUrl(code, { cid, create: create && !settled ? 1 : 0 }, loc));
      ws = s;
      const openTimer = timers.setTimeout(() => { if (ws === s && s.readyState !== 1) { try { s.close(); } catch {} lost(s); } }, 10000);
      s.onopen = () => {
        timers.clearTimeout(openTimer);
        lastHeard = now();
        s.send(JSON.stringify({ t: 'hello', name, avatar: session.avatar, cid }));
      };
      s.onmessage = (e) => {
        if (ws !== s) return;
        lastHeard = now();
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (!m || typeof m !== 'object') return;
        if (m.t === 'ping') { session.send({ t: 'pong' }); return; }
        if (m.t === 'pong') return;
        if (m.t === 'closed') { finish(); onStatus?.('closed'); return; }
        if (m.t === 'error' && ['taken', 'notfound', 'full', 'generic'].includes(m.code) && !settled) {
          finish(); ws = null; try { s.close(); } catch {}
          const err = netError(m.code === 'notfound' ? 'peer-unavailable' : m.code);
          if (m.code === 'taken') err.code = 'taken';
          settled = true; reject(err); return;
        }
        if (m.t === 'error' && m.code === 'notfound') { finish(); onStatus?.('lost'); return; } // la stanza non c'è più
        if (m.t === 'welcome') {
          tries = 0;
          if (!settled) { settled = true; resolve(session); }
          if (retrying) { retrying = false; onStatus?.('online'); }
        }
        onMessage(m);
      };
      s.onclose = () => { timers.clearTimeout(openTimer); lost(s); };
      s.onerror = () => {};
    }

    function lost(s) {
      if (ws !== s || closed) return;
      ws = null;
      if (!settled) { finish(); settled = true; reject(netError('network')); return; }
      if (!retrying) { retrying = true; onStatus?.('reconnecting'); }
      if (++tries > MAX_TRIES) { finish(); onStatus?.('lost'); return; }
      timers.clearTimeout(retryTimer);
      retryTimer = timers.setTimeout(() => { if (!closed && !ws) open(); }, retryDelay(tries - 1));
    }

    // Tornati sulla pagina (telefono sbloccato, app riaperta): riprovo subito.
    function onVisible() {
      if (doc.visibilityState !== 'visible' || closed || ws) return;
      if (retrying) { timers.clearTimeout(retryTimer); open(); }
    }
    doc?.addEventListener?.('visibilitychange', onVisible);

    // App nativa riportata in primo piano: canale chiuso o muto → ricollego subito.
    function onResume() {
      if (closed || !settled) return;
      if (!ws) { if (retrying) { timers.clearTimeout(retryTimer); open(); } return; }
      if (ws.readyState === 1 && now() - lastHeard > STALE_ON_RESUME_MS) {
        const s = ws; try { s.close(); } catch {} lost(s);
        if (!closed && !ws) { timers.clearTimeout(retryTimer); open(); }
      } else if (ws.readyState > 1) { const s = ws; lost(s); if (!closed && !ws) { timers.clearTimeout(retryTimer); open(); } }
    }
    const offResume = onAppResume(onResume);

    // Ping regolari (il server risponde pong); se tace troppo a lungo (rete caduta
    // senza avviso) chiudo e riprovo.
    const watch = timers.setInterval(() => {
      if (!settled || closed || !ws || ws.readyState !== 1) return;
      if (now() - lastHeard > SILENCE_MS) { const s = ws; try { s.close(); } catch {} lost(s); return; }
      try { ws.send(PING); } catch {}
    }, 1500);

    open();
  });
}

/** Apre una stanza nuova; se il codice è già in uso ne prova un altro. */
export async function createHost(opts) {
  for (let i = 0; ; i++) {
    try { return await connectRoom({ ...opts, code: opts.code || randomCode(), create: true }); }
    catch (e) { if (e.code !== 'taken' || i >= 5) throw e; opts = { ...opts, code: null }; }
  }
}

export function joinRoom(opts) {
  return connectRoom({ ...opts, create: false });
}

// ---------------------------------------------------------------------------
// Modalità prova: tutto in locale, con giocatori finti (?prova nell'indirizzo).
// Utile per vedere il gioco da soli, senza rete.
// ---------------------------------------------------------------------------
export function createPractice({ name, avatar = '', bots = 3, onMessage, settings }) {
  const cid = myCid();
  const botIds = Array.from({ length: bots }, (_, i) => 'bot' + i);
  const botNames = ['Nonna Pina', 'Zio Gino', 'Carmela', 'Totò', 'Ugo'];
  const BOT_AVATARS = ['svg:moka', 'svg:corno', 'svg:gatto', 'svg:vesuvio', 'svg:limone'];
  const views = {};
  const room = new Room({
    hostCid: cid,
    send: (to, m) => { if (to === cid) queueMicrotask(() => onMessage(m)); else botSee(to, m); },
    broadcast: m => { queueMicrotask(() => onMessage(m)); botIds.forEach(b => botSee(b, m)); },
  });
  let botTimers = [];
  function botSee(b, m) {
    if (m.t !== 'state') return;
    views[b] = m;
    const v = m.view;
    const i = m.seats.indexOf(b);
    if (i < 0 || v.phase !== 'playing') return;
    if (v.rules.slap && v.pile.length >= 2 && v.pile.at(-1).r === v.pile.at(-2).r && Math.random() < 0.55) {
      const rt = 350 + Math.random() * 700;
      const claim = { round: v.round, len: v.pile.length };
      botTimers.push(setTimeout(() => room.handle(b, { t: 'slap', ...claim, rt }), rt));
    }
    if (v.turn === i) {
      const delay = (m.lockMs || 0) + 450 + Math.random() * 650;
      botTimers.push(setTimeout(() => room.handle(b, { t: 'play' }), delay));
    }
    if (Math.random() < 0.04 && m.events.some(e => e.type === 'collect' && e.p === i)) {
      const lines = ['p:pay', 'p:shirt', '😂', '🔥'];
      setTimeout(() => room.handle(b, { t: 'emoji', e: lines[Math.floor(Math.random() * lines.length)] }), 500);
    }
  }
  room.handle(cid, { t: 'hello', name, avatar });
  botIds.forEach((b, i) => room.handle(b, { t: 'hello', name: botNames[i], avatar: BOT_AVATARS[i] }));
  if (settings) room.handle(cid, { t: 'settings', settings });
  const tick = setInterval(() => {
    for (const b of botIds) { const m = room.members.get(b); if (m) m.lastSeen = Date.now(); }
    room.tick();
  }, 2000);
  return {
    code: 'PROVA', cid, isHost: true, practice: true, room,
    send: m => room.handle(cid, m),
    close() { clearInterval(tick); botTimers.forEach(clearTimeout); },
  };
}
