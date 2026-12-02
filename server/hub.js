// Una stanza sul server: collega i WebSocket dei giocatori alla Room (js/room.js),
// che resta l'arbitro della partita. Non conosce né Cloudflare né Node: riceve
// "connessioni" con send(obj) e close(), così lo stesso codice gira nel Durable
// Object (server/worker.js), nel server di sviluppo (server/vite-plugin.js) e nei test.
//
// Niente timer perpetui: la stanza calcola la prossima scadenza (giro di controllo
// durante la partita, turno, host assente, stanza vuota) e chiede di essere
// svegliata solo allora con schedule(at). Sul Durable Object diventa un allarme
// dello storage, così tra una partita e l'altra la stanza può andare in ibernazione.
import { Room } from '../js/room.js';

const TICK_MS = 2000;            // durante la partita, ogni quanto si controlla chi c'è
const EMPTY_TTL = 10 * 60 * 1000; // stanza vuota: dopo 10 minuti si chiude

export function cleanCid(cid) {
  cid = String(cid || '');
  return /^[a-z0-9]{4,40}$/i.test(cid) ? cid : null;
}

export class RoomHub {
  /**
   * onSave(snapshot): lo stato è cambiato e va salvato.
   * onEmpty(): la stanza si è chiusa (lo snapshot salvato non serve più).
   * schedule(at): svegliami con processAlarm() all'istante at (0 = mai). Se manca, uso timers.
   * onStat(evento): statistiche anonime (stanza creata, partita iniziata/finita) col solo
   *   Paese di chi ha creato la stanza: niente codice, nomi o IP (vedi server/stats.js).
   */
  constructor({ timers = globalThis, now = () => Date.now(), onEmpty, onSave, schedule, seed, onStat } = {}) {
    this.t = timers;
    this.now = now;
    this.onEmpty = onEmpty;
    this.onSave = onSave;
    this.scheduleFn = schedule;
    this.onStat = onStat;
    this.country = null;      // Paese di chi ha creato la stanza (da request.cf.country)
    this.seed = seed;
    this.conns = new Map();   // cid → connessione
    this.room = null;
    this.tickAt = 0;          // prossimo giro di controllo (solo in partita)
    this.emptyAt = 0;         // quando chiudere la stanza rimasta vuota
    this.wakeAt = 0;
    this.wakeTimer = null;
    this.dirty = false;
  }

  get open() { return !!this.room; }

  /**
   * Un giocatore si collega. create = vuole aprire una stanza nuova con questo codice.
   * country: Paese della richiesta (solo per le statistiche, conta quello di chi crea).
   * Restituisce { message(obj), closed() } oppure null se la connessione è stata rifiutata.
   */
  connect(conn, { cid, create, country }) {
    cid = cleanCid(cid);
    if (!cid) return this.refuse(conn, 'generic');
    if (!this.room) {
      if (!create) return this.refuse(conn, 'notfound');
      this.start(cid);
      this.country = country || null;
      this.stat({ type: 'created' });
    } else if (create) {
      return this.refuse(conn, 'taken');
    }
    // Lo stesso giocatore da un'altra connessione (ricollegamento): vale la nuova.
    const old = this.conns.get(cid);
    if (old && old !== conn) { old.replaced = true; try { old.close(); } catch {} }
    this.conns.set(cid, conn);
    this.emptyAt = 0;
    this.changed();
    return this.bind(conn, cid);
  }

  // I gestori di una connessione già accettata (anche dopo un risveglio dall'ibernazione).
  bind(conn, cid) {
    return {
      message: (m) => {
        if (!m || typeof m !== 'object' || this.conns.get(cid) !== conn || !this.room) return;
        // Ping del client: sul Durable Object risponde l'edge, qui faccio lo stesso.
        if (m.t === 'ping') { try { conn.send({ t: 'pong' }); } catch {} this.room.handle(cid, { t: 'pong' }); return; }
        if (m.t === 'leave' && cid === this.room.hostCid) return this.hostLeaves(cid);
        this.room.handle(cid, m);
        if (m.t !== 'pong' && m.t !== 'emoji') this.changed();
      },
      closed: () => {
        if (this.conns.get(cid) !== conn) return;
        this.conns.delete(cid);
        this.room?.setConnected(cid, false);
        if (!this.conns.size) this.emptyAt = this.now() + EMPTY_TTL;
        this.changed();
      },
    };
  }

  // Chi ospita esce: se c'è ancora qualcuno il ruolo passa a lui, altrimenti si chiude.
  hostLeaves(cid) {
    const next = this.room.order.find(c => c !== cid && this.conns.has(c) && this.room.members.get(c)?.connected);
    if (!next) { this.shutdown(); return; }
    this.room.changeHost(next);
    this.room.onLeave(cid);
    this.changed();
  }

  refuse(conn, code) {
    try { conn.send({ t: 'error', code }); } catch {}
    try { conn.close(); } catch {}
    return null;
  }

  stat(ev) {
    try { this.onStat?.({ ...ev, country: this.country }); } catch {}
  }

  roomDeps() {
    return {
      stat: (ev) => this.stat(ev),
      timers: this.t,
      now: this.now,
      seed: this.seed,
      send: (to, m) => this.sendTo(to, m),
      broadcast: (m) => {
        for (const c of this.conns.values()) try { c.send(m); } catch {}
        // Ogni cambio di stato passa da qui (anche quelli dei timer della partita).
        if (m.t !== 'ping' && m.t !== 'emoji') this.changed();
      },
    };
  }

  start(hostCid) {
    this.room = new Room({ hostCid, hostLocal: false, ...this.roomDeps() });
  }

  // ---------- snapshot ----------
  snapshot() {
    return this.room ? { room: this.room.serialize(), emptyAt: this.emptyAt, country: this.country } : null;
  }

  /**
   * Ricostruisce la stanza da uno snapshot. conns: le connessioni ancora aperte
   * (cid → connessione), per esempio i WebSocket sopravvissuti all'ibernazione.
   */
  restore(snap, conns = new Map()) {
    if (!snap?.room) return;
    this.room = Room.deserialize(snap.room, this.roomDeps());
    this.country = snap.country || null;
    for (const [cid, c] of conns) if (this.room.members.has(cid)) this.conns.set(cid, c);
    // Chi risultava collegato ma non ha più un canale aperto non c'è.
    for (const m of this.room.members.values()) {
      if (m.connected && !this.conns.has(m.cid)) this.room.setConnected(m.cid, false);
    }
    this.emptyAt = this.conns.size ? 0 : (snap.emptyAt || this.now() + EMPTY_TTL);
    this.changed();
  }

  // ---------- sveglia ----------
  // Lo stato è cambiato: a fine giro salvo e ricalcolo la prossima sveglia (una volta sola).
  changed() {
    if (this.dirty) return;
    this.dirty = true;
    queueMicrotask(() => {
      this.dirty = false;
      if (!this.room) return;
      this.onSave?.(this.snapshot());
      this.reschedule();
    });
  }

  nextDeadline() {
    const r = this.room;
    if (!r) return 0;
    if (r.inGame()) this.tickAt ||= this.now() + TICK_MS;
    else this.tickAt = 0;
    const times = [this.tickAt, this.emptyAt, r.hostTimeoutAt(), r.nextDeadline()].filter(x => x > 0);
    return times.length ? Math.min(...times) : 0;
  }

  reschedule() {
    const at = this.nextDeadline();
    if (at === this.wakeAt) return;
    this.wakeAt = at;
    if (this.scheduleFn) { this.scheduleFn(at); return; }
    this.t.clearTimeout(this.wakeTimer); this.wakeTimer = null;
    if (at) this.wakeTimer = this.t.setTimeout(() => { this.wakeTimer = null; this.wakeAt = 0; this.processAlarm(); }, Math.max(0, at - this.now()));
  }

  // È arrivata la sveglia: faccio quello che è scaduto.
  processAlarm() {
    this.wakeAt = 0;
    const r = this.room;
    if (!r) return;
    const now = this.now();
    if (this.emptyAt && now >= this.emptyAt && !this.conns.size) { this.reset(); return; }
    if (this.tickAt && now >= this.tickAt) {
      this.tickAt = 0;
      this.refreshPresence();
      r.tick();
    } else {
      r.checkHostTimeout();
    }
    // Scadenze di turno o prese in sospeso perse in un riavvio: le riarmo.
    r.resumeTimers();
    this.reschedule(); // se qualcosa è cambiato, il salvataggio parte da broadcast()
  }

  // Sul Durable Object i ping dei client li gestisce l'edge: ne leggo l'orario.
  refreshPresence() {
    for (const [cid, c] of this.conns) {
      const t = c.lastPing?.();
      const m = this.room.members.get(cid);
      if (m && t && t > (m.lastSeen || 0)) m.lastSeen = t;
    }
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

  // Si chiude per tutti: avviso e chiudo.
  shutdown() {
    for (const c of this.conns.values()) {
      try { c.send({ t: 'closed' }); } catch {}
      try { c.close(); } catch {}
    }
    this.conns.clear();
    this.reset();
  }

  reset() {
    this.t.clearTimeout(this.wakeTimer); this.wakeTimer = null;
    if (this.room) { this.room.clearTurnTimer(); this.room.clearPendingTimer(); }
    this.room = null;
    this.country = null;
    this.tickAt = 0; this.emptyAt = 0; this.wakeAt = 0;
    this.scheduleFn?.(0);
    this.onEmpty?.();
  }
}
