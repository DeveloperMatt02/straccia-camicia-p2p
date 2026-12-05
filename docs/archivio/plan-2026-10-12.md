# Piano Operativo Dettagliato: Prossimi Step Straccia Camicia

Il presente documento definisce la roadmap chirurgica per l'implementazione dei 3 step successivi delineati nella sezione **4. Prossimi 3 step** di `TASKS.md`, conformemente ai vincoli di progetto (commit esclusivamente a nome `Matteo Trossi <matteo.trossi@mail.polimi.it>`, nessuna spesa non approvata, UI e commenti in italiano, vanilla JS con ES modules e Vite 8).

---

## 1. Mappa dei File e Funzioni da Modificare

| File | Natura Intervento | Funzioni / Simboli Coinvolti | Scopo |
| :--- | :--- | :--- | :--- |
| **`README.md`** | Modifica | Sezione iniziale (riga 11) | Verifica link "Gioca ora" su produzione Cloudflare |
| **`README.en.md`** | Modifica | Sezione iniziale (riga 11) | Verifica link "Play now" su produzione Cloudflare |
| **`package.json`** | Modifica | `dependencies`, `devDependencies`, `scripts` | Aggiunta Capacitor 8.x, plugin ufficiali e script build Android |
| **`capacitor.config.json`** | **Nuovo** | Configurazione JSON Capacitor | Configurazione app nativa (`appId: it.stracciacamicia.app`, `webDir: dist`) |
| **`.gitignore`** | Modifica | Voci di build e SDK Android | Esclusione cache Gradle, build artifacts e file locali Android |
| **`js/config.js`** | Modifica | `SERVER_URL`, `WEB_BASE_URL` | Costanti per URL WebSocket e URL pubblico di condivisione web |
| **`js/storage.js`** | **Nuovo** | `initStorage()`, `getPref()`, `setPref()` | Adapter preferenze con `@capacitor/preferences` e fallback sync su `localStorage` |
| **`js/audio.js`** | Modifica | `vib()`, `sfx()` | Integrazione vibrazione aptica nativa con `@capacitor/haptics` |
| **`js/net.js`** | Modifica | `roomUrl()`, `connectRoom()`, `onVisible()` | Normalizzazione schema WSS, gestione resume app con `@capacitor/app` |
| **`js/main.js`** | Modifica | `prefs`, `savePrefs()`, click `#btn-share`, `requestWakeLock()` | Persistenza preferenze, condivisione link web nativo tramite `@capacitor/share`, keep-awake |
| **`js/room.js`** | Modifica | `Room.constructor`, `Room.tick`, `Room.checkHostTimeout`, `Room.prototype.serialize`, `Room.deserialize` | Riassegnazione automatica host dopo 60s, serializzazione snapshot SQLite per DO |
| **`server/hub.js`** | Modifica | `RoomHub.connect`, `RoomHub.message`, `RoomHub.shutdown` | Gestione disconnessione vs leave dell'host con riassegnazione, callback salvataggio storage |
| **`server/worker.js`** | Modifica | `RoomDO` (classe completa), `default.fetch` | WebSocket Hibernation API, Durable Object `alarm()`, SQLite storage snapshot, `assetlinks.json` |
| **`tests/room.test.mjs`** | Modifica | Nuovi test case | Verifica riassegnazione host dopo 60s, verifica `serialize` / `deserialize` |
| **`tests/hub.test.mjs`** | Modifica | Nuovi test case | Verifica migrazione host e ciclo di vita con storage simulato |

---

## 2. Step 1 — Chiusura del Punto 2 in Produzione

### 2.1 Obiettivo
Rendere operativa e verificata al 100% l'infrastruttura Cloudflare Worker + Durable Objects (piano gratuito) in sostituzione definitiva di PeerJS/WebRTC/TURN, aggiornando la documentazione e convalidando i test sul campo.

### 2.2 Modifiche Chirurgiche

#### A. File: `js/net.js`
* **Funzione da modificare:** `roomUrl(code, params, loc = globalThis.location)` (righe 37–40)
* **Intervento chirurgico:**
  Nel caso in cui `SERVER_URL` venga configurato con schema HTTP/HTTPS (es. `https://straccia-camicia.matteotrossi002.workers.dev`), la funzione deve convertire lo schema automaticamente in `ws:` o `wss:`, evitando errori di connessione al costruttore `new WebSocket()`.
  ```javascript
  export function roomUrl(code, params, loc = globalThis.location) {
    let base = SERVER_URL || `${loc.protocol === 'https:' ? 'wss:' : 'ws:'}//${loc.host}`;
    if (base.startsWith('http://')) base = 'ws://' + base.slice(7);
    else if (base.startsWith('https://')) base = 'wss://' + base.slice(8);
    return `${base.replace(/\/$/, '')}/ws/${code}?${new URLSearchParams(params)}`;
  }
  ```

#### B. File: `README.md` e `README.en.md`
* **Righe coinvolte:** riga 11 di entrambi i file.
* **Intervento chirurgico:**
  Assicurare che l'URL di gioco punti all'istanza workers.dev attiva:
  `https://straccia-camicia.matteotrossi002.workers.dev/`.
  (Verificato già impostato nel commit `ee31cb0`; da convalidare dopo il primo `npm run deploy` effettivo).

### 2.3 Criteri di Accettazione e Verifica
1. Esecuzione del comando `npm run deploy` completata con successo senza errori di asset o di migrazione SQLite per `RoomDO`.
2. Accesso da due dispositivi fisici diversi (uno in Wi-Fi e uno su connessione dati 4G/5G).
3. Creazione della stanza con codice a 4 lettere; ingresso del secondo giocatore tramite scansione o link `?stanza=CODE`.
4. Disconnessione/chiusura forzata dell'applicazione del giocatore host durante una partita in corso: la partita continua senza interruzioni per i partecipanti rimasti.
5. Al rientro dell'host con lo stesso browser/scheda, il banner "Riconnessione..." si chiude e il giocatore riprende le proprie carte.

---

## 3. Step 2 — App Android con Capacitor (Capacitor 8.x)

### 3.1 Obiettivo
Generare il pacchetto Android nativo (APK debug firmabile e installabile in sideload) mantenendo un'unica base di codice condivisa con il web, supportando preferenze persistenti, feedback aptico avanzato, condivisione nativa e gestione del ciclo di vita dell'app (background/foreground).

### 3.2 Pacchetti e Dipendenze da Aggiungere (`package.json`)
Esecuzione di:
```bash
npm i @capacitor/core@^8.0.0 @capacitor/android@^8.0.0 @capacitor/preferences@^8.0.0 @capacitor/haptics@^8.0.0 @capacitor/share@^8.0.0 @capacitor/app@^8.0.0
npm i -D @capacitor/cli@^8.0.0
```

* **Script da aggiungere in `package.json`:**
  ```json
  "cap:sync": "cap sync",
  "android:build": "vite build && cap sync android",
  "android:open": "cap open android"
  ```

### 3.3 Creazione File di Configurazione: `capacitor.config.json`
Creare nella root del progetto:
```json
{
  "appId": "it.stracciacamicia.app",
  "appName": "Straccia Camicia",
  "webDir": "dist",
  "server": {
    "androidScheme": "https"
  }
}
```

### 3.4 Aggiornamento `.gitignore`
Aggiungere le cartelle generate da Android Studio e Gradle che non devono essere tracciate in Git:
```gitignore
# Android (Capacitor)
android/.gradle/
android/build/
android/app/build/
android/.idea/
android/*.iml
android/app/*.iml
android/local.properties
android/captures/
```
*(Nota: la cartella sorgente `android/` con i manifest, risorse e gradle wrapper resta invece versionata).*

### 3.5 Modifiche Chirurgiche ai File del Codice

#### A. File: `js/config.js`
* **Simboli da esportare:** `SERVER_URL`, `WEB_BASE_URL`
* **Intervento chirurgico:**
  Aggiungere `WEB_BASE_URL` per consentire all'app mobile di generare link di invito universali validi sul web anziché puntare a `http://localhost`:
  ```javascript
  export const SERVER_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SERVER_URL) || '';
  export const WEB_BASE_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_WEB_URL) || 'https://straccia-camicia.matteotrossi002.workers.dev';
  ```

#### B. Nuovo File: `js/storage.js`
* **Funzioni esportate:** `loadPrefs()`, `savePrefs(prefs)`
* **Intervento chirurgico:**
  Fornire un adapter unificato che usa `@capacitor/preferences` in ambiente nativo con fallback trasparente a `localStorage` nel browser:
  ```javascript
  import { Preferences } from '@capacitor/preferences';

  const PREFS_KEY = 'sc-prefs';
  const isCapacitor = typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.();

  export async function loadPrefs(defaults) {
    if (isCapacitor) {
      try {
        const { value } = await Preferences.get({ key: PREFS_KEY });
        return Object.assign({}, defaults, value ? JSON.parse(value) : {});
      } catch {
        return { ...defaults };
      }
    }
    try {
      const val = localStorage.getItem(PREFS_KEY);
      return Object.assign({}, defaults, val ? JSON.parse(val) : {});
    } catch {
      return { ...defaults };
    }
  }

  export function savePrefs(prefs) {
    const json = JSON.stringify(prefs);
    if (isCapacitor) {
      Preferences.set({ key: PREFS_KEY, value: json }).catch(() => {});
    }
    try { localStorage.setItem(PREFS_KEY, json); } catch {}
  }
  ```

#### C. File: `js/audio.js`
* **Funzione da modificare:** `vib(p)` (riga 54), `sfx(name)` (righe 71–74)
* **Intervento chirurgico:**
  In Android WebView i metodi `navigator.vibrate` standard possono essere soppressi se non associati a click diretto. Integrare `@capacitor/haptics`:
  ```javascript
  import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

  const isNative = typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.();

  function nativeVibe(name) {
    if (!vibrateOn || !isNative) return false;
    try {
      if (name === 'card' || name === 'turn') Haptics.impact({ style: ImpactStyle.Light });
      else if (name === 'pay' || name === 'collect') Haptics.impact({ style: ImpactStyle.Medium });
      else if (name === 'slap') Haptics.impact({ style: ImpactStyle.Heavy });
      else if (name === 'wrong') Haptics.notification({ type: NotificationType.Error });
      else if (name === 'win') Haptics.notification({ type: NotificationType.Success });
      else if (name === 'lose') Haptics.vibrate({ duration: 200 });
      return true;
    } catch { return false; }
  }

  function vib(p) {
    if (vibrateOn && navigator.vibrate) try { navigator.vibrate(p); } catch {}
  }

  export function sfx(name) {
    if (enabled && ctx && ctx.state === 'running' && SOUNDS[name]) try { SOUNDS[name](); } catch {}
    if (!nativeVibe(name) && VIBES[name] != null) vib(VIBES[name]);
  }
  ```

#### D. File: `js/main.js`
* **Punti di intervento:**
  1. **Inizializzazione Preferenze (righe 24–28):** Inizializzare le preferenze con caricamento sincrono/asincrono tramite `js/storage.js`.
  2. **Condivisione Invito (`#btn-share`, righe 274–283):**
     Sostituire la costruzione dell'URL con `WEB_BASE_URL` per evitare l'invio di link `http://localhost`:
     ```javascript
     const baseUrl = window.Capacitor?.isNativePlatform?.() ? WEB_BASE_URL : `${location.origin}${location.pathname}`;
     const url = `${baseUrl.replace(/\/$/, '')}/?stanza=${session.code}`;
     ```
     Integrare `@capacitor/share`:
     ```javascript
     import { Share } from '@capacitor/share';
     // Se nativo:
     if (window.Capacitor?.isNativePlatform?.()) {
       try {
         await Share.share({ title: 'Straccia Camicia', text, url, dialogTitle: t('share.title') });
         return;
       } catch (e) { if (e.name === 'AbortError') return; }
     }
     ```
  3. **Keep-Awake in Partita (righe 52, 915–917):**
     Garantire che lo schermo resti acceso durante la schermata `game` sia tramite `navigator.wakeLock` sia tramite opportuno flag nativo.

#### E. File: `js/net.js`
* **Punto di intervento:** Gestione evento resume applicazione (righe 125–130).
* **Intervento chirurgico:**
  Oltre al listener web `document.addEventListener('visibilitychange', onVisible)`, registrare l'evento di resume nativo:
  ```javascript
  import { App } from '@capacitor/app';

  if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.()) {
    App.addListener('appStateChange', ({ isActive }) => {
      if (isActive && !closed && !ws) {
        if (retrying) { timers.clearTimeout(retryTimer); open(); }
      }
    });
  }
  ```

#### F. File: `server/worker.js`
* **Punto di intervento:** Handler `fetch` predefinito (righe 41–47).
* **Intervento chirurgico:**
  Servire il file `/.well-known/assetlinks.json` con header `Content-Type: application/json` per abilitare gli Android App Links non appena configurata la firma dell'APK:
  ```javascript
  if (url.pathname === '/.well-known/assetlinks.json') {
    return new Response(JSON.stringify(ASSET_LINKS), {
      headers: { 'Content-Type': 'application/json' },
    });
  }
  ```

### 3.6 Criteri di Accettazione e Verifica
1. Esecuzione di `npx cap add android` e build dell'APK debug con `./gradlew assembleDebug` dentro `android/`.
2. Installazione tramite sideload (`adb install`) su smartphone Android o emulatore.
3. Funzionamento della modalità "Partita di prova" offline senza connessione internet.
4. Connessione a una stanza online ospitata su `workers.dev` in interoperabilità con un browser desktop/mobile.
5. Persistenza delle preferenze (nome, mazzo, avatar, audio) dopo chiusura forzata dell'applicazione e riapertura.

---

## 4. Step 3 — Robustezza e Costi del Server (Hibernation API, Alarms e Snapshot)

### 4.1 Obiettivo
Eliminare completamente il consumo continuativo di GB-secondi sui Durable Objects (attualmente limitati a ~28 ore-stanza totali al giorno nel piano Free di Cloudflare) migrando a:
1. **WebSocket Hibernation API** (`state.acceptWebSocket`, `webSocketMessage`, `webSocketClose`, `webSocketError`).
2. **Auto-response Ping** (`setWebSocketAutoResponse`) per gestire i ping di keep-alive all'edge senza risvegliare il DO.
3. **Gestione timer tramite Storage Alarms** (`state.storage.setAlarm` e `alarm()`), rimuovendo i `setInterval` perpetui a stanza inattiva.
4. **Snapshot dello stato su SQLite** dopo ogni evento e ripristino automatico nel costruttore di `RoomDO`.
5. **Riassegnazione automatica dell'host** al primo giocatore connesso se l'host originale resta offline per più di 60 secondi.

### 4.2 Modifiche Chirurgiche

#### A. File: `js/room.js`
* **Nuovi Simboli e Costanti:**
  * `export const HOST_TIMEOUT_MS = 60000;` (60 secondi)
* **Funzioni da modificare o aggiungere:**
  1. **Nuovo Metodo `checkHostTimeout()`:**
     Viene invocato ad ogni `tick()` o scadenza di controllo:
     ```javascript
     checkHostTimeout() {
       if (this.hostLocal) return;
       const host = this.members.get(this.hostCid);
       const now = this.now();
       if (!host || !host.connected) {
         const offlineDuration = now - (host?.lastSeen || 0);
         if (offlineDuration >= HOST_TIMEOUT_MS) {
           const nextHost = this.order.find(c => c !== this.hostCid && this.members.get(c)?.connected);
           if (nextHost) {
             this.hostCid = nextHost;
             this.pushLobby();
             this.broadcastRaw({ t: 'hostChanged', host: nextHost });
           }
         }
       }
     }
     ```
  2. **Modifica a `tick()` (righe 333–340):**
     Includere la chiamata a `this.checkHostTimeout()`:
     ```javascript
     tick() {
       const t = this.now();
       for (const m of this.members.values()) {
         if (this.hostLocal && m.cid === this.hostCid) continue;
         if (m.connected && t - (m.lastSeen || 0) > 7000) this.setConnected(m.cid, false);
       }
       this.checkHostTimeout();
       this.broadcastRaw({ t: 'ping' });
     }
     ```
  3. **Nuovo Metodo `serialize()`:**
     Estrae lo stato completo della stanza e dell'arbitro di gioco per il salvataggio in SQLite:
     ```javascript
     serialize() {
       return {
         hostCid: this.hostCid,
         hostLocal: this.hostLocal,
         order: [...this.order],
         members: Array.from(this.members.entries()),
         settings: { ...this.settings },
         scores: { ...this.scores },
         seats: [...this.seats],
         gamesPlayed: this.gamesPlayed,
         lockUntil: this.lockUntil,
         turnDeadline: this.turnDeadline,
         game: this.game ? JSON.parse(JSON.stringify(this.game)) : null,
       };
     }
     ```
  4. **Nuovo Metodo Statico `Room.deserialize(data, deps)`:**
     Ripristina un'istanza di `Room` a partire dallo snapshot memorizzato su disco:
     ```javascript
     static deserialize(data, { send, broadcast, timers = globalThis, now = () => Date.now(), seed } = {}) {
       const r = new Room({
         hostCid: data.hostCid,
         hostLocal: data.hostLocal,
         send, broadcast, timers, now, seed,
       });
       r.order = [...data.order];
       r.members = new Map(data.members);
       r.settings = { ...data.settings };
       r.scores = { ...data.scores };
       r.seats = [...data.seats];
       r.gamesPlayed = data.gamesPlayed;
       r.lockUntil = data.lockUntil;
       r.turnDeadline = data.turnDeadline;
       r.game = data.game;
       return r;
     }
     ```

#### B. File: `server/hub.js`
* **Punti di intervento:**
  1. **Gestione disconnessione e leave dell'host (righe 51–53):**
     Attualmente, se l'host invia `leave`, la stanza si chiude immediatamente per tutti (`this.shutdown()`).
     Modifica chirurgica: se ci sono altri giocatori connessi (`this.conns.size > 1`), invocare il passaggio di consegne dell'host al primo membro connesso prima di rimuovere l'utente:
     ```javascript
     if (m.t === 'leave') {
       if (cid === this.room.hostCid) {
         const nextHost = this.room.order.find(c => c !== cid && this.conns.has(c));
         if (nextHost) {
           this.room.hostCid = nextHost;
           this.room.pushLobby();
           this.room.broadcastRaw({ t: 'hostChanged', host: nextHost });
           this.room.onLeave(cid);
           return;
         }
         this.shutdown();
         return;
       }
       this.room.onLeave(cid);
       return;
     }
     ```
  2. **Callback `onSave`:**
     Consentire all'hub di notificare al Durable Object (`RoomDO`) ogni cambio di stato che richiede persistenza su storage.

#### C. File: `server/worker.js`
* **Classe da riscrivere:** `export class RoomDO` (righe 6–38)
* **Intervento chirurgico integrale:**
  Implementare l'Hibernation API e il gestore allarmi di Cloudflare Durable Objects:
  ```javascript
  import { RoomHub } from './hub.js';

  export class RoomDO {
    constructor(state, env) {
      this.state = state;
      this.env = env;
      this.hub = null;
      // Imposta la risposta automatica al ping all'edge per non svegliare il DO
      this.state.setWebSocketAutoResponse(
        new WebSocketRequestResponsePair(JSON.stringify({ t: 'ping' }), JSON.stringify({ t: 'pong' }))
      );
    }

    async initHub() {
      if (this.hub) return this.hub;
      const saved = await this.state.storage.get('room');
      this.hub = new RoomHub({
        onSave: async (snapshot) => {
          await this.state.storage.put('room', snapshot);
        },
        onEmpty: async () => {
          await this.state.storage.delete('room');
        },
      });
      if (saved) {
        this.hub.restore(saved);
      }
      return this.hub;
    }

    async fetch(request) {
      if (request.headers.get('Upgrade') !== 'websocket') {
        return new Response('Serve una connessione WebSocket', { status: 426 });
      }
      const url = new URL(request.url);
      const cid = url.searchParams.get('cid');
      const create = url.searchParams.get('create') === '1';

      const [client, server] = Object.values(new WebSocketPair());

      // Sfrutta l'Hibernation API anziché server.accept()
      this.state.acceptWebSocket(server, [cid]);
      server.serializeAttachment({ cid });

      const hub = await this.initHub();
      const conn = {
        send: (m) => { try { server.send(JSON.stringify(m)); } catch {} },
        close: () => { try { server.close(1000, 'bye'); } catch {} },
      };

      const h = hub.connect(conn, { cid, create });
      if (!h) {
        return new Response(null, { status: 101, webSocket: client });
      }

      // Salva snapshot iniziale
      await this.saveState();
      return new Response(null, { status: 101, webSocket: client });
    }

    async webSocketMessage(ws, message) {
      if (typeof message !== 'string' || message.length > 4096) return;
      let m; try { m = JSON.parse(message); } catch { return; }
      const { cid } = ws.deserializeAttachment() || {};
      if (!cid) return;

      const hub = await this.initHub();
      const h = hub.getHandler(cid);
      if (h) {
        h.message(m);
        await this.saveState();
        await this.scheduleNextAlarm();
      }
    }

    async webSocketClose(ws, code, reason, wasClean) {
      const { cid } = ws.deserializeAttachment() || {};
      if (!cid) return;
      const hub = await this.initHub();
      hub.getHandler(cid)?.closed();
      await this.saveState();
      await this.scheduleNextAlarm();
    }

    async webSocketError(ws, error) {
      await this.webSocketClose(ws, 1006, 'error', false);
    }

    async alarm() {
      // Risveglio programmato per scadenze di turno, reveal della carta o chiusura stanza vuota
      const hub = await this.initHub();
      hub.processAlarm();
      await this.saveState();
      await this.scheduleNextAlarm();
    }

    async scheduleNextAlarm() {
      const nextTime = this.hub?.nextDeadline();
      if (nextTime && nextTime > Date.now()) {
        await this.state.storage.setAlarm(nextTime);
      }
    }

    async saveState() {
      if (this.hub?.room) {
        await this.state.storage.put('room', this.hub.room.serialize());
      }
    }
  }
  ```

#### D. File: `tests/room.test.mjs`
* **Nuovi Test da Aggiungere:**
  1. `riassegnazione host al primo membro connesso dopo 60 s di assenza dell'host`:
     - Disconnettere `c0` con `room.setConnected('c0', false)`.
     - Avanzare l'orologio di 59 s: l'host resta `c0`.
     - Avanzare l'orologio oltre 60 s e chiamare `room.tick()`: `room.hostCid` diventa `c1`.
     - Verificare che `room.lobbyView().host === 'c1'`.
  2. `serializzazione e deserializzazione della stanza`:
     - Avviare una partita con 3 giocatori.
     - Eseguire diverse giocate e schiaffi.
     - Eseguire `const snapshot = room.serialize()`.
     - Ricostruire `const restored = Room.deserialize(snapshot, ...)`.
     - Verificare che mazzo comune, mani dei giocatori, turno corrente e punteggi coincidano fedelmente.

#### E. File: `tests/hub.test.mjs`
* **Nuovi Test da Aggiungere:**
  1. `sopravvivenza a riavvio/eviction simulata con Durable Object storage`:
     - Salvare lo stato dell'hub dopo una mossa.
     - Ricreare un nuovo `RoomHub` ripristinato dallo snapshot.
     - Verificare che i giocatori connessi possano continuare a inviare mosse senza perdita di turno o carte.

### 4.3 Criteri di Accettazione e Verifica
1. `npm test` passa integralmente includendo tutte le nuove suite di test per riassegnazione host e ripristino snapshot.
2. Nessun `setInterval` attivo quando la stanza è in attesa (idle) tra una partita e l'altra.
3. Riassegnazione automatica del ruolo di host testata e funzionante.
4. Sopravvivenza della partita al ciclo di eviction/sleep forzato su Cloudflare Worker.

---

## 5. Ordine di Esecuzione Consigliato

```
┌─────────────────────────────────────────────────────────────┐
│ FASE 1: Chiusura Step 1 (Produzione)                        │
│ - Verifica normalizzazione schemi wss in js/net.js          │
│ - Esecuzione npm run deploy su Cloudflare Workers           │
│ - Test reale su 2 dispositivi (Wi-Fi e 4G)                  │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ FASE 2: Robustezza & Costi Server (Step 3)                  │
│ - Implementazione timeout host e riassegnazione in room.js  │
│ - Metodi serialize / deserialize in room.js                 │
│ - Integrazione test unitari in tests/room.test.mjs          │
│ - Implementazione WebSocket Hibernation & Alarms in         │
│   server/worker.js e server/hub.js                          │
│ - Convalida test automatici con npm test                    │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ FASE 3: App Android con Capacitor 8.x (Step 2)              │
│ - Configurazione capacitor.config.json e script npm         │
│ - Creazione adapter js/storage.js                           │
│ - Integrazione @capacitor/haptics in js/audio.js            │
│ - Integrazione @capacitor/share e WEB_BASE_URL in js/main.js│
│ - Listener resume @capacitor/app in js/net.js               │
│ - Generazione progetto android/ e build APK debug           │
│ - Test sideload su smartphone/emulatore Android             │
└─────────────────────────────────────────────────────────────┘
```
