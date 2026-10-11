// Una stanza sul server: collega i WebSocket dei giocatori alla Room (js/room.js),
// che resta l'arbitro della partita. Non conosce né Cloudflare né Node: riceve
// "connessioni" con send(obj) e close(), così lo stesso codice gira nel Durable
// Object (server/worker.js), nel server di sviluppo (server/vite-plugin.js) e nei test.
import { Room } from '../js/room.js';

const TICK_MS = 2000;            // ogni quanto la stanza controlla chi c'è
const EMPTY_TTL = 10 * 60 * 1000; // stanza vuota: dopo 10 minuti si chiude

export function cleanCid(cid) {
  cid = String(cid || '');
  return /^[a-z0-9]{4,40}$/i.test(cid) ? cid : null;
}

export class RoomHub {
  constructor({ timers = globalThis, now = () => Date.now(), onEmpty, seed } = {}) {
    this.t = timers;
    this.now = now;
    this.onEmpty = onEmpty;
    this.seed = seed;
    this.conns = new Map();   // cid → connessione
    this.room = null;
    this.ticker = null;
    this.emptyTimer = null;
  }

  get open() { return !!this.room; }

  /**
   * Un giocatore si collega. create = vuole aprire una stanza nuova con questo codice.
   * Restituisce { message(obj), closed() } oppure null se la connessione è stata rifiutata.
   */
  connect(conn, { cid, create }) {
    cid = cleanCid(cid);
    if (!cid) return this.refuse(conn, 'generic');
    if (!this.room) {
      if (!create) return this.refuse(conn, 'notfound');
      this.start(cid);
    } else if (create) {
      return this.refuse(conn, 'taken');
    }
    // Lo stesso giocatore da un'altra connessione (ricollegamento): vale la nuova.
    const old = this.conns.get(cid);
    if (old && old !== conn) { old.replaced = true; try { old.close(); } catch {} }
    this.conns.set(cid, conn);
    this.t.clearTimeout(this.emptyTimer); this.emptyTimer = null;

    return {
      message: (m) => {
        if (!m || typeof m !== 'object' || this.conns.get(cid) !== conn || !this.room) return;
        // Chi ha creato la stanza la chiude per tutti quando esce.
        if (m.t === 'leave' && cid === this.room.hostCid) { this.shutdown(); return; }
        this.room.handle(cid, m);
      },
      closed: () => {
        if (this.conns.get(cid) !== conn) return;
        this.conns.delete(cid);
        this.room?.setConnected(cid, false);
        if (!this.conns.size) this.scheduleEmpty();
      },
    };
  }

  refuse(conn, code) {
    try { conn.send({ t: 'error', code }); } catch {}
    try { conn.close(); } catch {}
    return null;
  }

  start(hostCid) {
    this.room = new Room({
      hostCid,
      hostLocal: false,
      timers: this.t,
      now: this.now,
      seed: this.seed,
      send: (to, m) => this.sendTo(to, m),
      broadcast: (m) => { for (const c of this.conns.values()) try { c.send(m); } catch {} },
    });
    this.ticker = this.t.setInterval(() => this.room?.tick(), TICK_MS);
  }

  sendTo(cid, m) {
    const c = this.conns.get(cid);
    if (!c) return;
    try { c.send(m); } catch {}
    // Stanza piena o giocatore tolto: la sua connessione si chiude.
    if (m.t === 'error' && (m.code === 'full' || m.code === 'kicked')) {
      this.conns.delete(cid);
      try { c.close(); } catch {}
    }
  }

  scheduleEmpty() {
    this.t.clearTimeout(this.emptyTimer);
    this.emptyTimer = this.t.setTimeout(() => { if (!this.conns.size) this.reset(); }, EMPTY_TTL);
  }

  // Chi ha creato la stanza è uscito: avviso tutti e chiudo.
  shutdown() {
    for (const c of this.conns.values()) {
      try { c.send({ t: 'closed' }); } catch {}
      try { c.close(); } catch {}
    }
    this.conns.clear();
    this.reset();
  }

  reset() {
    this.t.clearInterval(this.ticker); this.ticker = null;
    this.t.clearTimeout(this.emptyTimer); this.emptyTimer = null;
    if (this.room) { this.room.clearTurnTimer(); this.room.clearPendingTimer(); }
    this.room = null;
    this.onEmpty?.();
  }
}
