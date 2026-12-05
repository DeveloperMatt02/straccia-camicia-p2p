// Test delle statistiche anonime e della dashboard admin: node tests/stats.test.mjs
import assert from 'node:assert/strict';
import { cleanEvent, cleanCountry, applyEvent, summarize, StatsStore, isAdmin, dayKey } from '../server/stats.js';
import { RoomHub } from '../server/hub.js';
import worker, { StatsDO } from '../server/worker.js';
import { fakeClock } from './fake-clock.mjs';

let passed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  -', name); }
  catch (e) { console.error('FAIL-', name); throw e; }
}

// Storage finto con la stessa forma di quello dei Durable Object.
function fakeStorage() {
  const m = new Map();
  return {
    map: m,
    async get(k) { return structuredClone(m.get(k)); },
    async put(k, v) { m.set(k, structuredClone(v)); },
    async list({ prefix = '' } = {}) { return new Map([...m].filter(([k]) => k.startsWith(prefix)).sort()); },
  };
}

const DAY = 86400e3;
const T0 = Date.UTC(2026, 11, 2, 12); // 2 dicembre 2026, mezzogiorno UTC
const TOKEN = 'prova-token-admin-lungo-abbastanza-123';

await test('un evento tiene solo i campi ammessi: niente nomi, codici, id o IP', async () => {
  const ev = cleanEvent({
    type: 'started', country: 'it', players: 3, settings: { slap: true, timer: 2.5, decks: 2, penitence: false, extra: 1 },
    name: 'Marco', code: 'KMRT', cid: 'abc123', ip: '1.2.3.4',
  });
  assert.deepEqual(ev, { type: 'started', country: 'IT', players: 3, settings: { slap: true, penitence: false, timer: '2.5', decks: 2 } });
  assert.equal(cleanEvent({ type: 'boh' }), null);
  assert.equal(cleanEvent(null), null);
  assert.equal(cleanEvent({ type: 'finished', players: 99, durationMs: -5 }).players, null);
  assert.equal(cleanEvent({ type: 'finished', players: 2, durationMs: -5 }).durationMs, null);
});

await test('Paese: solo codici ISO a due lettere, il resto è XX', async () => {
  assert.equal(cleanCountry('IT'), 'IT');
  assert.equal(cleanCountry('de'), 'DE');
  for (const bad of [undefined, '', 'T1', 'ITA', '1.2.3.4', '<b>']) assert.equal(cleanCountry(bad), 'XX');
});

await test('conteggi per giorno: stanze, partite, giocatori, varianti, durata, Paesi', async () => {
  let day;
  const add = (e) => { day = applyEvent(day, cleanEvent(e)); };
  add({ type: 'created', country: 'IT' });
  add({ type: 'created', country: 'IT' });
  add({ type: 'created', country: 'FR' });
  add({ type: 'started', country: 'IT', players: 3, settings: { slap: true, timer: 6, decks: 1, penitence: true } });
  add({ type: 'started', country: 'FR', players: 2, settings: { slap: false, timer: 0, decks: 2, penitence: true } });
  add({ type: 'finished', country: 'IT', players: 3, durationMs: 7 * 60000 });
  add({ type: 'finished', country: 'FR', players: 2, durationMs: 90000, draw: true });
  const s = summarize([['2026-12-02', day]]);
  assert.deepEqual(s.totals, { created: 3, started: 2, finished: 2, draws: 1 });
  assert.deepEqual(s.players, [[2, 1], [3, 1], [4, 0], [5, 0], [6, 0]]);
  assert.equal(s.variants.slap, 1);
  assert.equal(s.variants.penitence, 2);
  assert.deepEqual(s.variants.timer, [['0', 1], ['6', 1], ['2.5', 0]]);
  assert.deepEqual(s.variants.decks, [[1, 1], [2, 1], [3, 0]]);
  assert.equal(s.avgDurationMs, Math.round((7 * 60000 + 90000) / 2));
  assert.deepEqual(s.duration.filter(([, n]) => n), [['<2', 1], ['5-10', 1]]);
  // A parità di partite iniziate, prima chi ha creato più stanze
  assert.deepEqual(s.countries, [
    { code: 'IT', created: 2, started: 1, finished: 1 },
    { code: 'FR', created: 1, started: 1, finished: 1 },
  ]);
});

await test('StatsStore: un contatore per giorno UTC e filtro sul periodo', async () => {
  let now = T0 - 40 * DAY;
  const storage = fakeStorage();
  const store = new StatsStore(storage, () => now);
  assert.equal(await store.record({ type: 'created', country: 'ES' }), true);
  now = T0 - DAY;
  await store.record({ type: 'created', country: 'IT' });
  now = T0;
  await store.record({ type: 'created', country: 'IT' });
  assert.equal(await store.record({ type: 'hack' }), false);
  assert.deepEqual([...storage.map.keys()].sort(), ['day:' + dayKey(T0 - 40 * DAY), 'day:2026-12-01', 'day:2026-12-02']);
  const s30 = await store.summary({ days: 30 });
  assert.equal(s30.totals.created, 2);
  assert.deepEqual(s30.countries.map(c => c.code), ['IT']);
  const s365 = await store.summary({ days: 365 });
  assert.equal(s365.totals.created, 3);
  assert.equal((await store.summary({ days: 'boh' })).totals.created, 2); // valore strano: 30 giorni
});

await test('la stanza segnala creazione, inizio e fine col solo Paese di chi crea', async () => {
  const clock = fakeClock();
  const events = [];
  const hub = new RoomHub({ timers: clock.timers, now: clock.now, seed: 7, onStat: e => events.push(e) });
  const conn = () => ({ send() {}, close() {} });
  const m = hub.connect(conn(), { cid: 'host1', create: true, country: 'IT' });
  m.message({ t: 'hello', name: 'Marco' });
  const l = hub.connect(conn(), { cid: 'luca1', create: false, country: 'DE' });
  l.message({ t: 'hello', name: 'Luca' });
  m.message({ t: 'settings', settings: { timer: 6, decks: 1 } });
  m.message({ t: 'start' });
  // Si gioca a turno finché qualcuno vince (o la partita è dichiarata patta)
  for (let i = 0; i < 20000 && hub.room.game.phase === 'playing'; i++) {
    const g = hub.room.game;
    if (!g.pending) (hub.room.seats[g.turn] === 'host1' ? m : l).message({ t: 'play' });
    await clock.advance(1200);
  }
  assert.equal(hub.room.game.phase, 'over');
  assert.deepEqual(events.map(e => e.type), ['created', 'started', 'finished']);
  assert.ok(events.every(e => e.country === 'IT'), 'conta il Paese di chi ha creato la stanza');
  assert.equal(events[1].players, 2);
  assert.equal(events[1].settings.timer, 6);
  assert.ok(events[2].durationMs > 0);
  const raw = JSON.stringify(events);
  for (const leak of ['host1', 'luca1', 'Marco', 'Luca']) assert.ok(!raw.includes(leak), 'nessun dato personale: ' + leak);
});

await test('il Paese sopravvive al ripristino della stanza da snapshot', async () => {
  const clock = fakeClock();
  let snap = null;
  const hub = new RoomHub({ timers: clock.timers, now: clock.now, onSave: s => { snap = s; } });
  hub.connect({ send() {}, close() {} }, { cid: 'host1', create: true, country: 'PT' });
  await Promise.resolve(); await Promise.resolve();
  const hub2 = new RoomHub({ timers: clock.timers, now: clock.now });
  hub2.restore(snap);
  assert.equal(hub2.country, 'PT');
});

await test('accesso admin: solo con il segreto giusto, e solo se il segreto esiste', async () => {
  const req = (auth) => new Request('https://x/admin/api/stats', { headers: auth ? { Authorization: auth } : {} });
  const env = { ADMIN_TOKEN: TOKEN };
  assert.equal(await isAdmin(req('Bearer ' + TOKEN), env), true);
  assert.equal(await isAdmin(req('Bearer ' + TOKEN + 'x'), env), false);
  assert.equal(await isAdmin(req('Bearer '), env), false);
  assert.equal(await isAdmin(req(TOKEN), env), false);
  assert.equal(await isAdmin(req(), env), false);
  assert.equal(await isAdmin(req('Bearer corto'), { ADMIN_TOKEN: 'corto' }), false, 'un segreto troppo corto spegne la dashboard');
  assert.equal(await isAdmin(req('Bearer undefined'), {}), false);
});

await test('Worker: /admin e /admin/api/stats con StatsDO', async () => {
  const stats = new StatsDO({ storage: fakeStorage() });
  const STATS = { idFromName: () => 'global', get: () => ({ fetch: (url, init) => stats.fetch(new Request(url, init)) }) };
  const env = { STATS, ADMIN_TOKEN: TOKEN };
  const get = (path, e = env, headers = {}) => worker.fetch(new Request('https://gioco.test' + path, { headers }), e);

  // Senza segreto la dashboard non esiste
  assert.equal((await get('/admin', { STATS })).status, 404);
  assert.equal((await get('/admin/api/stats', { STATS })).status, 404);

  const page = await get('/admin');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.equal(page.headers.get('Cache-Control'), 'no-store');
  assert.match(page.headers.get('X-Robots-Tag'), /noindex/);
  const html = await page.text();
  assert.match(html, /Straccia Camicia · statistiche/);
  assert.ok(!html.includes(TOKEN), 'il segreto non finisce mai nella pagina');

  assert.equal((await get('/admin/api/stats')).status, 401);
  assert.equal((await get('/admin/api/stats', env, { Authorization: 'Bearer sbagliato-sbagliato-sbagliato' })).status, 401);

  // Le stanze mandano gli eventi al contatore
  for (const ev of [{ type: 'created', country: 'IT' }, { type: 'started', country: 'IT', players: 4, settings: { slap: true } }]) {
    const r = await stats.fetch(new Request('https://stats/record', { method: 'POST', body: JSON.stringify(ev) }));
    assert.equal(await r.text(), 'ok');
  }
  const res = await get('/admin/api/stats?days=7', env, { Authorization: 'Bearer ' + TOKEN });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.deepEqual(data.totals, { created: 1, started: 1, finished: 0, draws: 0 });
  assert.deepEqual(data.countries, [{ code: 'IT', created: 1, started: 1, finished: 0 }]);
  assert.deepEqual(data.players.find(([n]) => n === 4), [4, 1]);
});

console.log(`\n${passed} test superati`);
