# STATO — Straccia Camicia (snapshot 2026-12-02, branch feat/verticale-dashboard-schiaffo)

Memoria compatta per le sessioni agente. Leggi questo, non il repo intero. Aggiornalo a fine task (max ~60 righe).

## Stack e comandi
Vanilla JS (ES modules) + Vite 8, Node ≥ 20.19. Server: Cloudflare Worker + Durable Object `RoomDO` (una stanza per codice) + `StatsDO` (contatore statistiche), piano Free, SQLite. App: Capacitor 8 (Android, solo verticale).
- `npm run dev` · `npm run build` · `npm run deploy` (build + wrangler deploy) · `npm run android:build`
- `npm test`: 5 suite Node (engine, room, hub, net, stats), 65 test
- e2e: `npm run build && STRACCIA_TEST=1 npx vite preview --port 8765` poi `npm run test:e2e` (Playwright Python; senza installarlo: `uv run --with playwright python tests/e2e_multi.py`). 44 controlli.
- Worker in locale con dashboard: `.dev.vars` con `ADMIN_TOKEN=...` (gitignored), `npm run build && npx wrangler dev`

## Mappa del codice (righe)
- `js/engine.js` (295) regole · `js/room.js` (435) stanza/arbitro, serialize, eventi `stat` · `js/net.js` (258) WebSocket client, deep link
- `js/main.js` (1040) UI/flusso, schiaffo da pulsante/B/tavolo · `js/i18n.js` (463) it/en · `js/cards.js` · `js/avatars.js` · `js/audio.js` · `js/storage.js` · `js/config.js`
- `server/worker.js` (186) Worker + `RoomDO` (Hibernation) + `StatsDO` + rotte `/admin` + `assetlinks.json`
- `server/hub.js` (243) RoomHub, Paese di chi crea → `onStat` · `server/stats.js` (163) conteggi anonimi + `isAdmin` · `server/admin-page.js` pagina dashboard · `server/vite-plugin.js` stanze in dev (+ hook test)
- `tests/*.test.mjs` · `tests/e2e_multi.py` · `android/` (versionato)

## Fatto (verificato, test verdi)
1. Stanze server-authoritative su Cloudflare (niente più PeerJS/P2P, codice errore `notfound`)
2. DO con Hibernation + alarm + snapshot; host che esce o sparisce >60 s → ruolo al successivo; la stanza chiude solo all'ultimo che esce
3. Capacitor Android: plugin app/haptics/preferences/share; App Links; `screenOrientation="portrait"`
4. Browser telefono in orizzontale: avviso "Ruota il telefono" (solo touch bassi, desktop libero); PWA `orientation: portrait`
5. Schiaffo anche toccando mazzetto centrale/tavolo (`pointerdown` su `#table`, esclusa la fila `#me`), un solo invio per mazzetto
6. Open Graph/Twitter con URL assoluti, `public/social-preview.jpg`
7. Dashboard `/admin` (solo con segreto `ADMIN_TOKEN` ≥ 24 car.), conteggi per giorno UTC e Paese, niente dati personali

## Aperto / da fare fuori dal repo
- Merge del branch, `npm run deploy` (crea `StatsDO` con migrazione v2), `wrangler secret put ADMIN_TOKEN`
- Repo GitHub: Website = link workers.dev, topic (via peerjs/peer-to-peer/github-pages, + cloudflare-workers/durable-objects/websocket), disattivare GitHub Pages (404), eventuale rinomina in `straccia-camicia`
- Dopo il deploy: prova reale da telefono; anteprima con LinkedIn Post Inspector
- Release Android: `versionCode 1`, firma di rilascio; `ASSET_LINKS` ha solo l'impronta di DEBUG
- APK/Google Play (25 $) e iOS (Mac assente, 99 $/anno): rimandati, serve approvazione spesa
- Android 16+ su schermi grandi (≥600dp) può ignorare il blocco in verticale: lì resta l'interfaccia normale

## Vincoli
Commit solo a nome `Matteo Trossi <matteo.trossi@mail.polimi.it>`, nessuna riga Co-Authored-By/AI. Nessuna spesa o deploy senza approvazione. UI e commenti in italiano. Dev su Fedora, zsh (attenzione a `!`). `.claude/skills/impeccable/` è locale (gitignored, 23 MB).
