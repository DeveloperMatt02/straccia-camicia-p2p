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
function setup(opts = {}) {
  const clock = fakeClock();
  let emptied = 0;
  const hub = new RoomHub({ timers: clock.timers, now: clock.now, seed: 3, onEmpty: () => emptied++, ...opts });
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

await test('in partita chi non si fa sentire risulta disconnesso, anche chi ha creato la stanza', async () => {
  const { hub, clock } = setup();
  const m = join(hub, 'host1', 'Marco', true), l = join(hub, 'luca1', 'Luca');
  m.h.message({ t: 'start' });
  await flush(); // la sveglia si programma a fine giro
  await clock.advance(2100);
  assert.ok(m.c.last('ping'));
  for (let k = 0; k < 5; k++) { l.h.message({ t: 'ping' }); await clock.advance(1600); }
  assert.equal(l.c.last('pong')?.t, 'pong', 'al ping del client risponde il server');
  assert.equal(hub.room.members.get('host1').connected, false);
  assert.equal(hub.room.members.get('luca1').connected, true);
});

await test('stanza ferma in attesa: nessun timer attivo, nessun ping dal server', async () => {
  const { hub, clock } = setup();
  const m = join(hub, 'host1', 'Marco', true); join(hub, 'luca1', 'Luca');
  await flush();
  assert.equal(clock.pending(), 0);
  await clock.advance(60 * 1000);
  assert.equal(m.c.last('ping'), undefined);
  assert.equal(hub.room.members.get('host1').connected, true);
  // In partita si controlla chi c'è; a partita finita si torna fermi.
  m.h.message({ t: 'start' });
  await flush();
  assert.ok(clock.pending() > 0);
  for (const c of ['host1', 'luca1']) hub.room.setConnected(c, false);
  await clock.advance(24 * 3600 * 1000);
  assert.equal(hub.room.game.phase, 'over');
  assert.equal(clock.pending(), 0);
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

await test('chi ha creato la stanza esce con altri dentro: il ruolo passa al primo collegato', async () => {
  const { hub, emptied } = setup();
  const m = join(hub, 'host1', 'Marco', true), l = join(hub, 'luca1', 'Luca'), u = join(hub, 'ugo1', 'Ugo');
  m.h.message({ t: 'leave' });
  assert.equal(hub.open, true);
  assert.equal(hub.room.hostCid, 'luca1');
  assert.equal(u.c.last('hostChanged').host, 'luca1');
  assert.equal(u.c.last('lobby').host, 'luca1');
  assert.deepEqual(hub.room.order, ['luca1', 'ugo1']);
  assert.ok(!l.c.inbox.some(x => x.t === 'closed'));
  l.h.message({ t: 'start' });
  assert.ok(hub.room.game, 'il nuovo host può avviare');
  assert.equal(emptied(), 0);
});

await test('host scollegato da più di 60 s: il ruolo passa senza bisogno di ping periodici', async () => {
  const { hub, clock } = setup();
  const m = join(hub, 'host1', 'Marco', true), l = join(hub, 'luca1', 'Luca');
  m.h.closed();
  await clock.advance(59 * 1000);
  assert.equal(hub.room.hostCid, 'host1');
  await clock.advance(2000);
  assert.equal(hub.room.hostCid, 'luca1');
  assert.equal(l.c.last('hostChanged').host, 'luca1');
  assert.equal(clock.pending(), 0);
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

// Durable Object finto: lo storage è una copia (come SQLite) e l'allarme si fa scattare a mano.
function fakeStorage() {
  const st = { data: null, alarm: 0, saves: 0 };
  st.onSave = snap => { st.data = JSON.parse(JSON.stringify(snap)); st.saves++; };
  st.onEmpty = () => { st.data = null; };
  st.schedule = at => { st.alarm = at; };
  return st;
}

await test('con lo storage: allarmi al posto dei timer, niente sveglie a stanza ferma', async () => {
  const st = fakeStorage();
  const { hub, clock } = setup({ onSave: st.onSave, schedule: st.schedule, onEmpty: () => st.onEmpty() });
  const m = join(hub, 'host1', 'Marco', true); join(hub, 'luca1', 'Luca');
  await flush();
  assert.ok(st.data?.room, 'stato salvato');
  assert.equal(st.alarm, 0, 'in attesa nessun allarme');
  m.h.message({ t: 'start' });
  await flush();
  assert.equal(st.alarm, clock.now() + 2000, 'in partita: giro di controllo');
  const saves = st.saves;
  m.h.message({ t: 'pong' }); m.h.message({ t: 'ping' });
  await flush();
  assert.equal(st.saves, saves, 'ping e pong non scrivono sullo storage');
  // Tutti escono: allarme a 10 minuti, poi la stanza si chiude e lo storage si svuota.
  hub.room.game.phase = 'over';
  for (const c of [...hub.conns.keys()]) hub.bind(hub.conns.get(c), c).closed();
  await flush();
  assert.equal(st.alarm, clock.now() + 10 * 60 * 1000);
  await clock.advance(10 * 60 * 1000);
  hub.processAlarm();
  assert.equal(hub.open, false);
  assert.equal(st.data, null, 'storage svuotato');
  assert.equal(st.alarm, 0);
});

await test('sopravvivenza a riavvio/eviction simulata con Durable Object storage', async () => {
  const st = fakeStorage();
  const clock = fakeClock();
  const hub = new RoomHub({ timers: clock.timers, now: clock.now, seed: 3, onSave: st.onSave, schedule: st.schedule });
  const m = join(hub, 'host1', 'Marco', true), l = join(hub, 'luca1', 'Luca'), u = join(hub, 'ugo1', 'Ugo');
  m.h.message({ t: 'start' });
  await clock.advance(2000);
  const g = hub.room.game;
  const who = { host1: m, luca1: l, ugo1: u };
  for (let k = 0; k < 5; k++) { who[hub.room.seats[g.turn]].h.message({ t: 'play' }); await clock.advance(1200); }
  await flush();
  const before = JSON.parse(JSON.stringify(g));
  assert.deepEqual(st.data.room.game, before, 'l\'ultimo salvataggio è lo stato attuale');

  // Il Durable Object viene tolto dalla memoria: restano lo storage e i WebSocket di Marco e Luca
  // (Ugo nel frattempo ha chiuso).
  hub.onSave = hub.scheduleFn = hub.onEmpty = null; hub.reset(); // la vecchia istanza sparisce senza lasciare traccia
  const hub2 = new RoomHub({ timers: clock.timers, now: clock.now, onSave: st.onSave, schedule: st.schedule });
  const open = new Map([['host1', conn()], ['luca1', conn()]]);
  hub2.restore(st.data, open);
  const g2 = hub2.room.game;
  assert.deepEqual(g2.players.map(p => p.hand), before.players.map(p => p.hand), 'nessuna carta persa');
  assert.deepEqual(g2.pile, before.pile);
  assert.equal(g2.turn, before.turn, 'nessun turno perso');
  assert.equal(hub2.room.members.get('ugo1').connected, false, 'chi non ha più il canale aperto è scollegato');
  assert.equal(hub2.room.members.get('host1').connected, true);

  // I giocatori collegati continuano a giocare sugli stessi canali.
  const h2 = { host1: hub2.bind(open.get('host1'), 'host1'), luca1: hub2.bind(open.get('luca1'), 'luca1') };
  await clock.advance(1500);
  const plays = g2.plays;
  for (let k = 0; k < 6; k++) {
    const cid = hub2.room.seats[g2.turn];
    h2[cid]?.message({ t: 'play' }); // Ugo gioca da solo
    await clock.advance(1500);
  }
  assert.ok(g2.plays > plays + 3, 'la partita va avanti');
  assert.ok(open.get('luca1').last('state'), 'gli aggiornamenti arrivano ai canali sopravvissuti');
  await flush();
  assert.equal(st.data.room.game.plays, g2.plays, 'e lo storage segue');
});

await test('risveglio da allarme dopo un riavvio: il turno scaduto viene giocato', async () => {
  const st = fakeStorage();
  const clock = fakeClock();
  const hub = new RoomHub({ timers: clock.timers, now: clock.now, seed: 3, onSave: st.onSave, schedule: st.schedule });
  const m = join(hub, 'host1', 'Marco', true), l = join(hub, 'luca1', 'Luca');
  m.h.message({ t: 'settings', settings: { timer: 6 } });
  m.h.message({ t: 'start' });
  await flush();
  const snap = st.data, plays = hub.room.game.plays;
  // Muore senza che i timer in memoria scattino: al suo posto un orologio nuovo.
  const clock2 = fakeClock();
  await clock2.advance(clock.now() + 20 * 1000);
  const hub2 = new RoomHub({ timers: clock2.timers, now: clock2.now, onSave: st.onSave, schedule: st.schedule });
  hub2.restore(snap, new Map([['host1', m.c], ['luca1', l.c]]));
  hub2.processAlarm(); // l'allarme dello storage ha svegliato la stanza
  await clock2.advance(10);
  assert.equal(hub2.room.game.plays, plays + 1);
});

console.log(`\n${passed} test superati`);
