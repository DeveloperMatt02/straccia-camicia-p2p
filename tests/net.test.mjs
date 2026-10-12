// Test del collegamento alla stanza (js/net.js) con WebSocket finti: node tests/net.test.mjs
import assert from 'node:assert/strict';
import { RoomHub } from '../server/hub.js';
import { fakeClock } from './fake-clock.mjs';

globalThis.sessionStorage = (() => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; })();
const net = await import('../js/net.js');

let passed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  -', name); }
  catch (e) { console.error('FAIL-', name); throw e; }
}

// Una "rete" finta: i WebSocket del gioco parlano con dei RoomHub in memoria.
function fakeNet(clock) {
  const hubs = new Map();
  const state = { down: false, sockets: [] };
  class FakeWS {
    constructor(url) {
      this.url = url; this.readyState = 0; state.sockets.push(this);
      const u = new URL(url);
      const code = u.pathname.split('/').pop();
      clock.timers.setTimeout(() => {
        if (state.down) { this.readyState = 3; this.onclose?.(); return; }
        let hub = hubs.get(code); if (!hub) { hub = new RoomHub({ timers: clock.timers, now: clock.now }); hubs.set(code, hub); }
        this.readyState = 1; this.onopen?.();
        const conn = { send: m => clock.timers.setTimeout(() => this.readyState === 1 && !this.silent && this.onmessage?.({ data: JSON.stringify(m) }), 1),
          close: () => clock.timers.setTimeout(() => this.close(), 1) };
        this.h = hub.connect(conn, { cid: u.searchParams.get('cid'), create: u.searchParams.get('create') === '1' });
      }, 5);
    }
    send(s) { if (this.readyState !== 1) return; const m = JSON.parse(s); clock.timers.setTimeout(() => this.h?.message(m), 1); }
    close() { if (this.readyState === 3) return; this.readyState = 3; this.h?.closed(); this.onclose?.(); }
  }
  return { FakeWS, hubs, state };
}

const loc = { protocol: 'https:', host: 'gioco.example' };

await test('indirizzo della stanza: stesso sito, wss in https', () => {
  assert.equal(net.roomUrl('KMRT', { cid: 'abc', create: 1 }, loc), 'wss://gioco.example/ws/KMRT?cid=abc&create=1');
  assert.equal(net.roomUrl('KMRT', { cid: 'abc' }, { protocol: 'http:', host: 'localhost:5173' }), 'ws://localhost:5173/ws/KMRT?cid=abc');
});

await test('codice stanza dai link d\'invito', () => {
  const site = 'https://straccia-camicia.matteotrossi002.workers.dev';
  assert.equal(net.inviteCode(`${site}/?stanza=kmrt`), 'KMRT');
  assert.equal(net.inviteCode(`${site}/ABCD`), 'ABCD');
  assert.equal(net.inviteCode(`${site}/abcd/`), 'ABCD');
  assert.equal(net.inviteCode(`${site}/`), '');
  assert.equal(net.inviteCode(`${site}/carte/dorso.webp`), '');
  assert.equal(net.inviteCode('non è un indirizzo'), '');
});

await test('app nativa: le stanze sono sul sito pubblico, non su localhost', async () => {
  const { pickServerUrl } = await import('../js/config.js');
  const web = 'https://straccia.example.workers.dev';
  const native = pickServerUrl({ native: true, webUrl: web });
  assert.equal(native, web);
  assert.equal(pickServerUrl({ native: false, webUrl: web }), '', 'nel browser: stesso sito');
  assert.equal(pickServerUrl({ native: true, serverUrl: 'wss://altro.example', webUrl: web }), 'wss://altro.example');
  const webview = { protocol: 'https:', host: 'localhost' };
  assert.equal(net.roomUrl('KMRT', { cid: 'abc' }, webview, native), 'wss://straccia.example.workers.dev/ws/KMRT?cid=abc');
  assert.equal(net.roomUrl('KMRT', { cid: 'abc' }, webview, 'http://192.168.1.5:5173/'), 'ws://192.168.1.5:5173/ws/KMRT?cid=abc');
  assert.equal(net.roomUrl('KMRT', { cid: 'abc' }, webview, 'straccia.example.workers.dev'), 'wss://straccia.example.workers.dev/ws/KMRT?cid=abc');
});

await test('crea una stanza, un altro entra; codice sbagliato: stanza non trovata', async () => {
  const clock = fakeClock(); const { FakeWS } = fakeNet(clock);
  const got = [];
  const p = net.createHost({ name: 'Marco', code: 'ABCD', onMessage: m => got.push(m), WS: FakeWS, timers: clock.timers, now: clock.now, loc });
  await clock.advance(50);
  const host = await p;
  assert.equal(host.isHost, true);
  assert.ok(got.some(m => m.t === 'lobby'));
  sessionStorage.setItem('sc-cid', 'secondo1');
  const p2 = net.joinRoom({ code: 'ABCD', name: 'Luca', onMessage: () => {}, WS: FakeWS, timers: clock.timers, now: clock.now, loc });
  await clock.advance(50);
  assert.equal((await p2).isHost, false);
  const p3 = net.joinRoom({ code: 'ZZZZ', name: 'Ugo', onMessage: () => {}, WS: FakeWS, timers: clock.timers, now: clock.now, loc });
  const r3 = p3.catch(e => e);
  await clock.advance(50);
  assert.equal((await r3).code, 'peer-unavailable');
});

await test('linea caduta: avviso, ricollegamento da solo, stesso posto', async () => {
  const clock = fakeClock(); const { FakeWS, hubs, state } = fakeNet(clock);
  sessionStorage.setItem('sc-cid', 'marco123');
  const status = [];
  const p = net.createHost({ name: 'Marco', code: 'LINE', onMessage: () => {}, onStatus: s => status.push(s), WS: FakeWS, timers: clock.timers, now: clock.now, loc });
  await clock.advance(50);
  const s = await p;
  state.down = true;
  s._drop();
  assert.deepEqual(status, ['reconnecting']);
  await clock.advance(10000);
  assert.equal(hubs.get('LINE').room.members.get('marco123').connected, false);
  state.down = false;
  await clock.advance(6000);
  assert.deepEqual(status, ['reconnecting', 'online']);
  assert.equal(hubs.get('LINE').room.members.get('marco123').connected, true);
  assert.equal(hubs.get('LINE').room.order.length, 1, 'nessun posto doppio');
});

await test('server muto (niente ping per 7 s): si ricollega', async () => {
  const clock = fakeClock(); const { FakeWS, state } = fakeNet(clock);
  sessionStorage.setItem('sc-cid', 'muto1234');
  const status = [];
  const p = net.createHost({ name: 'Marco', code: 'MUTE', onMessage: () => {}, onStatus: x => status.push(x), WS: FakeWS, timers: clock.timers, now: clock.now, loc });
  await clock.advance(50);
  await p;
  // la connessione resta "aperta" ma non arriva più nulla
  state.sockets.at(-1).silent = true;
  await clock.advance(9000);
  assert.ok(status.includes('reconnecting'));
  await clock.advance(5000);
  assert.ok(status.includes('online'));
});

await test('la stanza non esiste più al ricollegamento: si torna all\'inizio', async () => {
  const clock = fakeClock(); const { FakeWS, hubs } = fakeNet(clock);
  sessionStorage.setItem('sc-cid', 'gone1234');
  const status = [];
  const p = net.createHost({ name: 'Marco', code: 'GONE', onMessage: () => {}, onStatus: x => status.push(x), WS: FakeWS, timers: clock.timers, now: clock.now, loc });
  await clock.advance(50);
  const s = await p;
  hubs.delete('GONE'); // per esempio il server è stato riavviato
  s._drop();
  await clock.advance(3000);
  assert.deepEqual(status, ['reconnecting', 'lost']);
});

await test('codice già in uso: ne prova un altro', async () => {
  const clock = fakeClock(); const { FakeWS, hubs } = fakeNet(clock);
  sessionStorage.setItem('sc-cid', 'primo123');
  const p = net.createHost({ name: 'A', code: 'SAME', onMessage: () => {}, WS: FakeWS, timers: clock.timers, now: clock.now, loc });
  await clock.advance(50); await p;
  sessionStorage.setItem('sc-cid', 'secon123');
  const p2 = net.createHost({ name: 'B', code: 'SAME', onMessage: () => {}, WS: FakeWS, timers: clock.timers, now: clock.now, loc });
  await clock.advance(100);
  const s2 = await p2;
  assert.notEqual(s2.code, 'SAME');
  assert.equal(hubs.size, 2);
});

console.log(`\n${passed} test superati`);
