// Il server su Cloudflare: serve il sito (cartella dist/) e ospita le stanze.
// Ogni stanza è un Durable Object, una piccola "istanza" dedicata a un codice
// (es. KMRT) dove si collegano i telefoni dei giocatori via WebSocket.
import { RoomHub } from './hub.js';

// Android App Links: da riempire con package e impronta SHA-256 della firma dell'APK.
const ASSET_LINKS = [];

export class RoomDO {
  constructor(state, env) {
    this.state = state;
    this.hub = new RoomHub();
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Serve una connessione WebSocket', { status: 426 });
    }
    const url = new URL(request.url);
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    const conn = {
      send: (m) => server.send(JSON.stringify(m)),
      close: () => server.close(1000, 'bye'),
    };
    const h = this.hub.connect(conn, {
      cid: url.searchParams.get('cid'),
      create: url.searchParams.get('create') === '1',
    });
    if (h) {
      server.addEventListener('message', (e) => {
        if (typeof e.data !== 'string' || e.data.length > 4096) return;
        let m; try { m = JSON.parse(e.data); } catch { return; }
        h.message(m);
      });
      server.addEventListener('close', () => h.closed());
      server.addEventListener('error', () => h.closed());
    }
    return new Response(null, { status: 101, webSocket: client });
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
