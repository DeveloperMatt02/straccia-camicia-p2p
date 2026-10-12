// Il server su Cloudflare: serve il sito (cartella dist/) e ospita le stanze.
// Ogni stanza è un Durable Object, una piccola "istanza" dedicata a un codice
// (es. KMRT) dove si collegano i telefoni dei giocatori via WebSocket.
import { RoomHub, cleanCid } from './hub.js';

const PING = JSON.stringify({ t: 'ping' }); // deve coincidere con quello che manda js/net.js
const PONG = JSON.stringify({ t: 'pong' });

// Android App Links: da riempire con package e impronta SHA-256 della firma dell'APK.
const ASSET_LINKS = [];

// La stanza usa la WebSocket Hibernation API: quando nessuno gioca il Durable Object
// può essere tolto dalla memoria (niente costo a tempo) e i WebSocket restano aperti
// all'edge. I ping dei client ricevono risposta direttamente dall'edge, le scadenze
// diventano allarmi dello storage e lo stato è salvato su SQLite a ogni cambiamento:
// al risveglio (messaggio, chiusura, allarme o riavvio) la stanza si ricostruisce da lì.
export class RoomDO {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.conns = new WeakMap(); // WebSocket → connessione per il RoomHub
    this.state.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    this.hub = new RoomHub({
      onSave: (snap) => { this.state.storage.put('room', snap); },
      onEmpty: () => { this.state.storage.deleteAll(); },
      schedule: (at) => { if (at) this.state.storage.setAlarm(at); else this.state.storage.deleteAlarm(); },
    });
    state.blockConcurrencyWhile(async () => {
      const snap = await this.state.storage.get('room');
      const open = new Map();
      for (const ws of this.state.getWebSockets()) {
        const cid = ws.deserializeAttachment()?.cid;
        if (cid && ws.readyState === 1) open.set(cid, this.connFor(ws)); // solo quelli ancora aperti
      }
      if (snap) this.hub.restore(snap, open);
      // Stanza non più salvata ma qualcuno è ancora collegato: non c'è più.
      else for (const c of open.values()) this.hub.refuse(c, 'notfound');
    });
  }

  connFor(ws) {
    let c = this.conns.get(ws);
    if (!c) {
      c = {
        send: (m) => { try { ws.send(JSON.stringify(m)); } catch {} },
        close: () => { try { ws.close(1000, 'bye'); } catch {} },
        lastPing: () => this.state.getWebSocketAutoResponseTimestamp(ws)?.getTime() || 0,
      };
      this.conns.set(ws, c);
    }
    return c;
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Serve una connessione WebSocket', { status: 426 });
    }
    const url = new URL(request.url);
    const cid = cleanCid(url.searchParams.get('cid'));
    const [client, server] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ cid });
    this.hub.connect(this.connFor(server), { cid, create: url.searchParams.get('create') === '1' });
    return new Response(null, { status: 101, webSocket: client });
  }

  handlerFor(ws) {
    const cid = ws.deserializeAttachment()?.cid;
    return cid ? this.hub.bind(this.connFor(ws), cid) : null;
  }

  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > 4096) return;
    let m; try { m = JSON.parse(data); } catch { return; }
    this.handlerFor(ws)?.message(m);
  }

  async webSocketClose(ws) {
    this.handlerFor(ws)?.closed();
    try { ws.close(1000, 'bye'); } catch {}
  }

  async webSocketError(ws) {
    this.handlerFor(ws)?.closed();
  }

  async alarm() {
    this.hub.processAlarm();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/ws\/([A-Z]{4})$/);
    if (m) return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(request);
    if (url.pathname === '/.well-known/assetlinks.json') {
      return new Response(JSON.stringify(ASSET_LINKS), {
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return env.ASSETS.fetch(request);
  },
};
