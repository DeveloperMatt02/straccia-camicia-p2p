# HANDOFF — Straccia Camicia (repo `DeveloperMatt02/straccia-camicia-p2p`, branch `main`)

Stack: vanilla JS (ES modules) + Vite 8, Node ≥ 20.19, server = Cloudflare Worker + Durable Objects (piano Free, 0 €). Dev su Fedora Linux, shell zsh (attenzione a `!` tra virgolette doppie).
Vincoli: commit **solo** a nome `Matteo Trossi <matteo.trossi@mail.polimi.it>`, nessuna riga Co-Authored-By/attribuzione AI. Nessuna spesa senza approvazione. Chiedere conferma all'utente prima di modifiche al codice non concordate. UI e commenti in italiano (i18n it/en in `js/i18n.js`).

## 1. Obiettivo del task corrente
Portare il gioco (web, multiplayer 2–6 giocatori) a un'architettura multipiattaforma **web + Android + iOS** con un solo codice:
1. ✅ Riordino con Vite
2. ✅ Stanze server-authoritative su Cloudflare (sostituiscono PeerJS/WebRTC/TURN)
3. ⏳ App Android con Capacitor (APK in sideload, poi Google Play quando decidono di spendere 25 $)
4. ⏸ iOS/App Store rimandato (niente Mac; build futura via Codemagic, serve Apple Developer 99 $/anno)

## 2. Completato
**Commit `eff1a7e`** (su GitHub) — gameplay/UX
- `js/engine.js`: presa in sospeso (`st.pending`, `resolvePending()`): l'ultima carta pagata resta visibile; schiaffo possibile durante la pausa.
- `js/room.js`: `REVEAL_PAUSE=1000ms`, `pendingTimer`, `cleanAvatar()`, messaggio `profile` (avatar anche in partita).
- `js/main.js`, `css/style.css`, `index.html`: schermata benvenuto (nome/mazzo/avatar, `prefs.setup` in localStorage `sc-prefs`), menu ⋯ in home, picker avatar, animazione schiaffo a vuoto (`flyUnder`, `.under-stack`, “N sotto”).
- `js/avatars.js` (nuovo): 12 avatar SVG + 18 emoji, `avatarHTML()`, codici `''|svg:<id>|emoji:<e>`.
- Test: `tests/engine.test.mjs`, `tests/room.test.mjs`, `tests/net.test.mjs`, `tests/e2e_multi.py`.

**Commit `28cd251`** (su GitHub) — riordino Vite
- `vite.config.js` (base `./`, out `dist/`), `package.json` (script dev/build/preview/test), asset in `public/` (`public/carte/`, `icon.svg`, `manifest.webmanifest`), font self-hosted `@fontsource-variable/*` (import in `js/main.js`, nomi in `css/style.css`, `js/cards.js`).

**Commit “Stanze su Cloudflare”** (file `stanze-cloudflare.patch`, da applicare con `git am` su `28cd251`; **verificare che sia su `origin/main`**)
- `server/hub.js` (`RoomHub`: collega connessioni `{send,close}` alla `Room`; codici errore `notfound|taken|full|kicked|generic`; host che esce (`leave`) → `closed` a tutti; stanza vuota chiusa dopo 10 min).
- `server/worker.js` (Worker: `/ws/<CODICE>` → Durable Object `RoomDO`, resto → `env.ASSETS`).
- `server/vite-plugin.js` (stanze dentro Vite per `npm run dev/preview`; endpoint `/__test/room/...` solo con `STRACCIA_TEST=1`).
- `wrangler.toml` (assets `./dist`, binding `ROOMS`, migrazione `new_sqlite_classes = ["RoomDO"]`).
- `js/net.js` riscritto: WebSocket, ricollegamento con backoff, ping watchdog, retry codice `taken`; `createPractice` (bot offline) invariato.
- `js/config.js`: `SERVER_URL` (da `VITE_SERVER_URL`, vuoto = stessa origine).
- Rimossi: PeerJS, STUN/TURN e chiave Metered, `tests/mock-peer.js`, `.github/workflows/pages.yml`.
- Test: `tests/hub.test.mjs`, `tests/net.test.mjs`, `tests/fake-clock.mjs`, `tests/e2e_multi.py` (usa server locale).
- Verifiche fatte: `npm test` (4 suite) verde; e2e a 3 dispositivi verde; prova su `wrangler dev` reale con host offline → partita continua.

Comandi: `npm run dev` · `npm test` · `npm run build && STRACCIA_TEST=1 npx vite preview --port 8765` + `python3 tests/e2e_multi.py` · `npm run deploy` (build + `wrangler deploy`, login già fatto).

## 3. Problemi aperti
- **Deploy non confermato**: l'utente deve ancora eseguire/verificare `npm run deploy` e una partita reale da telefoni su `*.workers.dev`.
- **README**: link “Gioca ora” punta ancora a GitHub Pages (`README.md:11`); `README.en.md:11` ha segnaposto `TUO-NOME-UTENTE`. Aggiornare con l'URL workers.dev (sed fornito, zsh-safe).
- **GitHub Pages vecchio** ancora online con la versione P2P: da disattivare (Settings → Pages) dopo il passaggio.
- **Costi DO**: `RoomDO` usa `server.accept()` + `setInterval`/`setTimeout` → niente hibernation, durata fatturata per tutta la vita della stanza (Free: 13.000 GB-s/giorno ≈ ~28 h-stanza/giorno). Ok per amici; da ottimizzare (Hibernation API + alarms + stato in storage) se cresce.
- **Host**: se chi ha creato la stanza resta disconnesso, nessuno può cambiare regole/avviare rivincita (manca riassegnazione host).
- Bug segnalato dall'utente “schiaffo non paga”: engine verificato corretto (paga sotto il mazzetto); reso visibile, nessun caso riprodotto di mancato pagamento.
- `localStorage` in WebView iOS può essere svuotato → in app usare `@capacitor/preferences`.

## 4. Prossimi 3 step
1. **Chiudere il punto 2 in produzione**
   - `npm run deploy`, test reale 2+ telefoni (Wi-Fi e 4G), chiusura app di chi ospita durante la partita.
   - Aggiornare README (IT/EN) con URL definitivo; commit a nome utente.
   - Accettazione: stanza creabile/joinabile da link `?stanza=CODE`, nessun errore console, banner di ricollegamento che sparisce.

2. **App Android con Capacitor (Capacitor 8.x)**
   - `npm i @capacitor/core @capacitor/android` + `-D @capacitor/cli`; `npx cap init` (appId es. `it.stracciacamicia.app`, `webDir: dist`); `npx cap add android`.
   - Build con `VITE_SERVER_URL=wss://<host>.workers.dev` (le stanze non sono sulla stessa origine in app); verificare che `js/net.js` costruisca `${SERVER_URL}/ws/<CODE>?cid=…`.
   - Plugin: `@capacitor/preferences` (persistenza `sc-prefs`, con fallback localStorage su web), `@capacitor/haptics` (vibrazione), `@capacitor/share` (link invito), `@capacitor/app` (resume → ricollegamento immediato), keep-awake in partita.
   - ✅ App Links Android: intent-filter `autoVerify` su `straccia-camicia.matteotrossi002.workers.dev` in `AndroidManifest.xml`, dominio **verified** su dispositivo (`pm get-app-links`), il link apre l'app con il codice già nel riquadro "Entra" (`?stanza=CODE` o `/CODE`, ad app chiusa o aperta: `onInviteLink` in `js/net.js`). `ASSET_LINKS` in `server/worker.js` contiene l'impronta della firma **di debug**: con la firma di rilascio va aggiunta anche quella.
   - Output: APK debug firmato installabile in sideload (Android Studio su Fedora), icone/splash da `public/icon.svg`, `android/` versionato, `.gitignore` aggiornato; script `npm run android` (build + `cap sync`).
   - Accettazione: partita online tra APK e browser, modalità prova offline funzionante, preferenze persistenti dopo kill dell'app.

3. **Robustezza/costi del server**
   - `RoomDO` → WebSocket Hibernation API (`state.acceptWebSocket`, `webSocketMessage/Close`), timer → `state.storage.setAlarm` (un alarm che gestisce coda di scadenze), snapshot `Room`+`game` in `state.storage` dopo ogni evento e ripristino nel costruttore.
   - Riassegnazione host al primo membro connesso se l'host è offline > 60 s (in `js/room.js`, con test).
   - Ping applicativo sostituito da `setWebSocketAutoResponse` dove possibile.
   - Accettazione: `npm test` + e2e verdi; stanza sopravvive a eviction simulata; nessun `setInterval` attivo a stanza ferma.
