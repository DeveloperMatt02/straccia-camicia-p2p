// Statistiche anonime delle partite per la dashboard admin (/admin).
//
// Privacy: si salvano solo CONTEGGI per giorno (UTC) e per Paese. Niente IP, nomi,
// codici stanza, identificativi dei giocatori o orari precisi: un evento diventa
// "+1" in un contatore e non resta altro. Il Paese arriva da request.cf.country
// (deciso da Cloudflare, mai dal client).
//
// Questo file non conosce Cloudflare: StatsStore lavora su uno storage con
// get/put/list (quello di un Durable Object, oppure una Map nei test).

export const EVENT_TYPES = ['created', 'started', 'finished'];
const TIMERS = ['0', '6', '2.5'];
const DURATION_BUCKETS = [[2, '<2'], [5, '2-5'], [10, '5-10'], [20, '10-20'], [40, '20-40'], [Infinity, '40+']]; // minuti
const MAX_DAYS = 400;

// Codice ISO a due lettere; tutto il resto (assente, Tor "T1", valori strani) è "XX".
export function cleanCountry(c) {
  c = String(c || '').toUpperCase();
  return /^[A-Z]{2}$/.test(c) && c !== 'T1' ? c : 'XX';
}

export function dayKey(ts) {
  return new Date(ts).toISOString().slice(0, 10);
}

function emptyDay() {
  return {
    created: 0, started: 0, finished: 0, draws: 0,
    players: {},                                   // n. giocatori → partite iniziate
    slap: 0, penitence: 0, timer: {}, decks: {},   // varianti delle partite iniziate
    durSumMs: 0, durN: 0, dur: {},                 // durata delle partite finite
    countries: {},                                 // Paese → { created, started, finished }
  };
}

const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

/** Riduce un evento ai soli campi ammessi; null se non valido. */
export function cleanEvent(ev) {
  if (!ev || typeof ev !== 'object' || !EVENT_TYPES.includes(ev.type)) return null;
  const out = { type: ev.type, country: cleanCountry(ev.country) };
  if (ev.type === 'started' || ev.type === 'finished') {
    const p = Math.round(Number(ev.players));
    out.players = p >= 2 && p <= 6 ? p : null;
  }
  if (ev.type === 'started') {
    const s = ev.settings || {};
    out.settings = {
      slap: s.slap === true,
      penitence: s.penitence === true,
      timer: TIMERS.includes(String(s.timer)) ? String(s.timer) : '0',
      decks: [1, 2, 3].includes(s.decks) ? s.decks : 1,
    };
  }
  if (ev.type === 'finished') {
    const d = Number(ev.durationMs);
    out.durationMs = Number.isFinite(d) && d >= 0 ? Math.min(d, 24 * 3600e3) : null;
    out.draw = ev.draw === true;
  }
  return out;
}

/** Aggiunge un evento (già pulito) ai contatori di un giorno. */
export function applyEvent(day, ev) {
  day ||= emptyDay();
  inc(day, ev.type);
  const c = (day.countries[ev.country] ||= { created: 0, started: 0, finished: 0 });
  inc(c, ev.type);
  if (ev.type === 'started') {
    if (ev.players) inc(day.players, ev.players);
    if (ev.settings.slap) day.slap++;
    if (ev.settings.penitence) day.penitence++;
    inc(day.timer, ev.settings.timer);
    inc(day.decks, ev.settings.decks);
  }
  if (ev.type === 'finished') {
    if (ev.draw) day.draws++;
    if (ev.durationMs != null) {
      day.durSumMs += ev.durationMs; day.durN++;
      const min = ev.durationMs / 60000;
      inc(day.dur, DURATION_BUCKETS.find(([lim]) => min < lim)[1]);
    }
  }
  return day;
}

/**
 * Riassunto per la dashboard. days: array di [YYYY-MM-DD, contatori].
 * from: primo giorno incluso (YYYY-MM-DD) oppure '' per tutto.
 */
export function summarize(days, { from = '' } = {}) {
  const sel = days.filter(([d]) => !from || d >= from).sort(([a], [b]) => a.localeCompare(b));
  const tot = emptyDay();
  const merge = (dst, src) => { for (const [k, v] of Object.entries(src || {})) inc(dst, k, v); };
  for (const [, d] of sel) {
    for (const k of ['created', 'started', 'finished', 'draws', 'slap', 'penitence', 'durSumMs', 'durN']) tot[k] += d[k] || 0;
    for (const k of ['players', 'timer', 'decks', 'dur']) merge(tot[k], d[k]);
    for (const [cc, v] of Object.entries(d.countries || {})) merge(tot.countries[cc] ||= {}, v);
  }
  return {
    from: sel[0]?.[0] || null,
    to: sel.at(-1)?.[0] || null,
    totals: { created: tot.created, started: tot.started, finished: tot.finished, draws: tot.draws },
    avgDurationMs: tot.durN ? Math.round(tot.durSumMs / tot.durN) : null,
    duration: DURATION_BUCKETS.map(([, k]) => [k, tot.dur[k] || 0]),
    players: [2, 3, 4, 5, 6].map(n => [n, tot.players[n] || 0]),
    variants: {
      slap: tot.slap, penitence: tot.penitence,
      timer: TIMERS.map(t => [t, tot.timer[t] || 0]),
      decks: [1, 2, 3].map(n => [n, tot.decks[n] || 0]),
    },
    countries: Object.entries(tot.countries)
      .map(([code, v]) => ({ code, created: v.created || 0, started: v.started || 0, finished: v.finished || 0 }))
      .sort((a, b) => b.started - a.started || b.created - a.created || a.code.localeCompare(b.code)),
    days: sel.map(([date, d]) => ({ date, created: d.created, started: d.started, finished: d.finished })),
  };
}

/** I contatori su uno storage chiave/valore (Durable Object storage o finto). */
export class StatsStore {
  constructor(storage, now = () => Date.now()) {
    this.storage = storage;
    this.now = now;
  }

  async record(raw) {
    const ev = cleanEvent(raw);
    if (!ev) return false;
    const key = 'day:' + dayKey(this.now());
    const day = applyEvent(await this.storage.get(key), ev);
    await this.storage.put(key, day);
    return true;
  }

  async summary({ days = 30 } = {}) {
    const all = await this.storage.list({ prefix: 'day:' });
    const rows = [...all].map(([k, v]) => [k.slice(4), v]);
    days = Math.max(1, Math.min(Number(days) || 30, MAX_DAYS));
    const from = dayKey(this.now() - (days - 1) * 86400e3);
    return summarize(rows, { from });
  }
}

// ---------- accesso admin ----------
// Il segreto sta in ADMIN_TOKEN (wrangler secret put ADMIN_TOKEN), mai nel codice.
// Confronto a tempo costante sugli hash, così la durata non rivela quanti caratteri tornano.
async function sha256(s) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
}

export const MIN_TOKEN_LEN = 24;

/** true se la richiesta porta "Authorization: Bearer <ADMIN_TOKEN>". */
export async function isAdmin(request, env) {
  const secret = env?.ADMIN_TOKEN;
  if (typeof secret !== 'string' || secret.length < MIN_TOKEN_LEN) return false;
  const m = /^Bearer (.+)$/.exec(request.headers.get('Authorization') || '');
  if (!m) return false;
  const [a, b] = await Promise.all([sha256(m[1]), sha256(secret)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
