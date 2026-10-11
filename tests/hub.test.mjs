// Test della stanza sul server (RoomHub): node tests/hub.test.mjs
import assert from 'node:assert/strict';
import { RoomHub } from '../server/hub.js';
import { fakeClock } from './fake-clock.mjs';

let passed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  -', name); }
  catch (e) { console.error('FAIL-', name); throw e; }
}

function conn() {
  const c = { inbox: [], closed: false, send: m => c.inbox.push(m), close() { c.closed = true; } };
  c.last = t => [...c.inbox].reverse().find(m => m.t === t);
  return c;
}
function setup() {
  const clock = fakeClock();
  let emptied = 0;
  const hub = new RoomHub({ timers: clock.timers, now: clock.now, seed: 3, onEmpty: () => emptied++ });
  return { hub, clock, emptied: () => emptied };
}
const join = (hub, cid, name, create = false) => {
  const c = conn(); const h = hub.connect(c, { cid, create });
  h?.message({ t: 'hello', name, cid });
  return { c, h };
};
const flush = () => new Promise(r => setTimeout(r, 0));

await test('crea, entra, codice già preso, stanza inesistente', async () => {
  const { hub } = setup();
  const a = conn();
  assert.equal(hub.connect(a, { cid: 'aaaa1', create: false }), null);
  assert.equal(a.last('error').code, 'notfound');
  assert.equal(a.closed, true);
  const host = join(hub, 'host1', 'Marco', true);
  assert.equal(host.c.last('welcome').host, 'host1');
  const b = conn();
  assert.equal(hub.connect(b, { cid: 'other1', create: true }), null);
  assert.equal(b.last('error').code, 'taken');
  const luca = join(hub, 'luca1', 'Luca');
  assert.deepEqual(luca.c.last('lobby').members.map(m => m.name), ['Marco', 'Luca']);
});

await test('id non valido rifiutato', async () => {
  const { hub } = setup();
  const c = conn();
  assert.equal(hub.connect(c, { cid: '<script>', create: true }), null);
  assert.equal(hub.open, false);
});

await test('si gioca: chi ha creato la stanza è un giocatore come gli altri', async () => {
  const { hub, clock } = setup();
  const m = join(hub, 'host1', 'Marco', true), l = join(hub, 'luca1', 'Luca');
  m.h.message({ t: 'start' });
  await clock.advance(2000);
  const room = hub.room;
  const turnCid = room.seats[room.game.turn];
  (turnCid === 'host1' ? m : l).h.message({ t: 'play' });
  await flush();
  assert.equal(room.game.plays, 1);
  // Marco perde la linea: le sue carte giocano da sole, gli altri continuano.
  m.h.closed();
  assert.equal(room.members.get('host1').connected, false);
  const before = room.game.plays;
  for (let k = 0; k < 6; k++) {
    if (room.seats[room.game.turn] === 'luca1') l.h.message({ t: 'play' });
    await clock.advance(1500);
  }
  assert.ok(room.game.plays > before + 2, 'la partita va avanti senza chi ospita');
  // Marco torna con lo stesso id e riprende il posto.
  const m2 = join(hub, 'host1', 'Marco');
  assert.equal(room.members.get('host1').connected, true);
  assert.ok(m2.c.last('welcome'));
});

await test('chi non risponde ai ping risulta disconnesso, anche chi ha creato la stanza', async () => {
  const { hub, clock } = setup();
  const m = join(hub, 'host1', 'Marco', true); join(hub, 'luca1', 'Luca');
  await clock.advance(2100);
  assert.ok(m.c.last('ping'));
  await clock.advance(8000);
  assert.equal(hub.room.members.get('host1').connected, false);
});

await test('una nuova connessione dello stesso giocatore sostituisce la vecchia', async () => {
  const { hub } = setup();
  const a = join(hub, 'host1', 'Marco', true);
  const b = join(hub, 'host1', 'Marco');
  assert.equal(a.c.closed, true);
  a.h.closed(); // la vecchia si chiude dopo: non deve segnare Marco come disconnesso
  assert.equal(hub.room.members.get('host1').connected, true);
  a.h.message({ t: 'start' }); // i messaggi dalla vecchia connessione si ignorano
  assert.equal(hub.room.game, null);
  assert.equal(b.c.closed, false);
});

await test('chi viene tolto o trova la stanza piena viene scollegato', async () => {
  const { hub } = setup();
  const m = join(hub, 'host1', 'Marco', true);
  const others = [];
  for (let i = 0; i < 5; i++) others.push(join(hub, 'pl' + i + 'x', 'P' + i));
  const extra = join(hub, 'extra1', 'Extra');
  assert.equal(extra.c.last('error').code, 'full');
  assert.equal(extra.c.closed, true);
  m.h.message({ t: 'kick', cid: 'pl0x' });
  assert.equal(others[0].c.last('error').code, 'kicked');
  assert.equal(others[0].c.closed, true);
  assert.equal(hub.room.order.length, 5);
});

await test('chi ha creato la stanza esce: avviso a tutti e stanza chiusa', async () => {
  const { hub, emptied } = setup();
  const m = join(hub, 'host1', 'Marco', true), l = join(hub, 'luca1', 'Luca');
  l.h.message({ t: 'leave' }); // un ospite che esce non chiude nulla
  assert.equal(hub.open, true);
  m.h.message({ t: 'leave' });
  assert.ok(l.c.inbox.some(x => x.t === 'closed'));
  assert.equal(l.c.closed, true);
  assert.equal(hub.open, false);
  assert.equal(emptied(), 1);
});

await test('stanza vuota per 10 minuti: si chiude', async () => {
  const { hub, clock } = setup();
  const m = join(hub, 'host1', 'Marco', true);
  m.h.closed();
  await clock.advance(9 * 60 * 1000);
  assert.equal(hub.open, true, 'si può ancora rientrare');
  await clock.advance(2 * 60 * 1000);
  assert.equal(hub.open, false);
});

console.log(`\n${passed} test superati`);
