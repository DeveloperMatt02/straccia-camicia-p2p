// Stanze in locale per lo sviluppo: con `npm run dev` o `npm run preview`
// Vite risponde anche su /ws/CODICE, come farà Cloudflare online.
// Usa lo stesso RoomHub del server vero.
import { WebSocketServer } from 'ws';
import { RoomHub } from './hub.js';

export function localRooms({ testHooks = false } = {}) {
  const hubs = new Map();
  const hubFor = (code) => {
    let hub = hubs.get(code);
    if (!hub) {
      hub = new RoomHub({ onEmpty: () => { if (hubs.get(code) === hub) hubs.delete(code); } });
      hubs.set(code, hub);
    }
    return hub;
  };

  const attach = (server) => {
    const httpServer = server.httpServer;
    if (!httpServer) return;
    const wss = new WebSocketServer({ noServer: true });
    httpServer.on('upgrade', (req, socket, head) => {
      const url = new URL(req.url, 'http://localhost');
      const m = url.pathname.match(/\/ws\/([A-Z]{4})$/);
      if (!m) return; // le altre connessioni (es. aggiornamento live di Vite) non sono nostre
      wss.handleUpgrade(req, socket, head, (ws) => {
        const conn = {
          send: (o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); },
          close: () => ws.close(1000, 'bye'),
        };
        const h = hubFor(m[1]).connect(conn, {
          cid: url.searchParams.get('cid'),
          create: url.searchParams.get('create') === '1',
        });
        if (!h) return;
        ws.on('message', (d) => { let o; try { o = JSON.parse(String(d)); } catch { return; } h.message(o); });
        ws.on('close', () => h.closed());
        ws.on('error', () => h.closed());
      });
    });

    // Solo per i test automatici (STRACCIA_TEST=1): guardare e preparare una partita.
    if (testHooks) {
      server.middlewares.use('/__test/room/', (req, res) => {
        const [code, action] = req.url.replace(/^\//, '').split(/[/?]/);
        const room = hubs.get(code)?.room;
        res.setHeader('Content-Type', 'application/json');
        if (!room) { res.statusCode = 404; res.end('{}'); return; }
        if (action === 'pile' && req.method === 'POST') {
          let body = '';
          req.on('data', (c) => { body += c; });
          req.on('end', () => {
            room.game.pile.push(...JSON.parse(body));
            room.broadcastState([]);
            res.end('{"ok":true}');
          });
          return;
        }
        const g = room.game;
        res.end(JSON.stringify({
          members: room.order.length,
          connected: room.order.map((c) => room.members.get(c)?.connected),
          plays: g?.plays ?? 0,
          phase: g?.phase ?? null,
        }));
      });
    }
  };

  return {
    name: 'straccia-local-rooms',
    configureServer: attach,
    configurePreviewServer: attach,
  };
}
