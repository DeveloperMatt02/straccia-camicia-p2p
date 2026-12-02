# STATO — Straccia Camicia (snapshot 2026-10-16, main @ a4c28eb)

Memoria compatta per le sessioni agente. Leggi questo, non il repo intero. Aggiornalo a fine task (max ~60 righe).

## Stack e comandi
Vanilla JS (ES modules) + Vite 8, Node ≥ 20.19. Server: Cloudflare Worker + Durable Object `RoomDO` (piano Free). App: Capacitor 8 (Android).
`npm run dev` · `npm test` (4 suite, 22 test) · `npm run build` · `npm run deploy` · `npm run android:build` · e2e: `npm run test:e2e` (Python, richiede preview con `STRACCIA_TEST=1`).

## Mappa del codice (righe)
- `js/engine.js` (295) regole di gioco · `js/room.js` (426) stanza, host, serialize/deserialize · `js/net.js` (258) WebSocket client, deep link
- `js/main.js` (1012) UI/flusso · `js/i18n.js` (461) it/en · `js/cards.js` · `js/avatars.js` · `js/audio.js` (suoni+haptics) · `js/storage.js` (prefs) · `js/config.js`
- `server/worker.js` (Worker + `RoomDO` Hibernation + `assetlinks.json`) · `server/hub.js` (RoomHub) · `server/vite-plugin.js` (stanze in dev)
- `tests/*.test.mjs` (engine, room, hub, net) · `tests/e2e_multi.py` · `android/` (versionato)

## Fatto (verificato nel codice, `npm test` verde)
1. Riordino Vite · 2. Stanze server-authoritative su Cloudflare (PeerJS/TURN rimossi)
3. DO con WebSocket Hibernation + alarm + snapshot storage; riassegnazione host dopo 60 s (con test)
4. Capacitor Android: plugin app/haptics/preferences/share integrati; `roomUrl` normalizza http→ws; App Links `autoVerify` + `onInviteLink`
5. README IT/EN già puntano a `straccia-camicia.matteotrossi002.workers.dev`

## Aperto / non verificabile dal repo
- Deploy in produzione + prova reale con 2+ telefoni (Wi-Fi e 4G), host che chiude l'app
- Release Android: `versionCode 1`, firma di rilascio; `ASSET_LINKS` in `server/worker.js` ha solo l'impronta di DEBUG → aggiungere quella di release
- Disattivare il vecchio GitHub Pages (versione P2P)
- APK/Google Play (25 $) e iOS (Mac assente, Apple Developer 99 $/anno): rimandati, serve approvazione spesa
- Branch `ui/impeccable-design` e `DeveloperMatt02/tasks-next-steps-code` = identici a main (vuoti); 2 worktree Orca orfani (`prunable`): `git worktree prune`

## Documenti obsoleti (rumore di contesto)
- `plan.md` (25 KB) descrive step già fatti: NON leggerlo, va rigenerato/svuotato per ogni task
- `TASKS.md` elenca ancora come "prossimi" step 1–3 già completati nel codice: da riallineare

## Vincoli
Commit solo a nome `Matteo Trossi <matteo.trossi@mail.polimi.it>`, nessuna riga Co-Authored-By/AI. Nessuna spesa senza approvazione. UI e commenti in italiano. Dev su Fedora, zsh (attenzione a `!`).
