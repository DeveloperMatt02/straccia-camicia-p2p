<p align="center">
  <img src="docs/social-preview.jpg" alt="Straccia Camicia, il gioco di carte italiano online" width="820">
</p>

<p align="center">
  <b>Il gioco di carte italiano, online con gli amici.</b><br>
  Ognuno dal suo telefono o PC, da 2 a 6 giocatori. Gratis, senza registrazione.
</p>

<p align="center">
  <a href="https://straccia-camicia.matteotrossi002.workers.dev/"><b>Gioca ora</b></a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="README.en.md">English version</a>
</p>

---

<table align="center">
  <tr>
    <td align="center"><img src="docs/screenshots/stanza.jpg" width="190" alt="La stanza con il codice da condividere"></td>
    <td align="center"><img src="docs/screenshots/tavolo.jpg" width="190" alt="Il tavolo durante una partita"></td>
    <td align="center"><img src="docs/screenshots/fine.jpg" width="190" alt="Fine partita con la classifica della serata"></td>
    <td align="center"><img src="docs/screenshots/table-en.jpg" width="190" alt="Il tavolo in inglese con le carte piacentine"></td>
  </tr>
  <tr>
    <td align="center"><sub>Crei la stanza e mandi il codice</sub></td>
    <td align="center"><sub>Asso, due e tre fanno pagare</sub></td>
    <td align="center"><sub>Classifica e rivincita</sub></td>
    <td align="center"><sub>Anche in inglese, con le piacentine</sub></td>
  </tr>
</table>

## Cos'è

Straccia Camicia (o scamicia, cavacamisa, tras in camisa, pela gallina, a seconda di dove sei cresciuto) è il gioco di carte con cui tanti hanno imparato a usare il mazzo italiano. Questa è una versione per giocarci a distanza: uno crea una stanza, manda il link al gruppo, e ognuno gira le sue carte dal proprio telefono.

- **Online tra amici**: stanza con codice di 4 lettere o link da condividere, da 2 a 6 giocatori.
- **Gira su tutto**: telefono, tablet e PC, direttamente dal browser. Si può aggiungere alla schermata Home come un'app. Sul telefono si gioca in verticale.
- **Gratis davvero**: sito e stanze girano sul piano gratuito di Cloudflare. Funziona su qualsiasi rete, anche 4G/5G.
- **Tutte le regole**, più le varianti regionali da scegliere per ogni stanza.
- **Carte vere**: napoletane e piacentine dalle scansioni di mazzi reali, più uno stile moderno con i numeri grandi, comodo sul telefono. Ognuno sceglie il suo alla prima apertura e lo cambia quando vuole, anche a partita in corso.
- **Avatar**: l'iniziale del nome, un disegno fatto apposta (moka, cornetto, Vesuvio, i quattro semi…) o un'emoji. Nome, mazzo e avatar restano salvati nel browser.
- **Italiano e inglese**: ognuno sceglie la sua lingua, anche nella stessa partita.
- **Sfottò, suoni e vibrazione**, classifica della serata e rivincita al volo.
- **Prova contro il computer** per imparare le regole da soli, anche senza internet.

## Le regole

Si gioca con il mazzo italiano da 40 carte. Le carte vengono divise coperte e nessuno guarda il proprio mazzetto.

1. A turno ognuno gira la prima carta del suo mazzetto al centro del tavolo.
2. Asso, due e tre fanno pagare: il giocatore successivo deve girare 1, 2 o 3 carte.
3. Se mentre paghi esce un asso, un due o un tre, smetti di pagare e tocca al prossimo pagare a te.
4. Se finisci di pagare senza carte buone, chi ha giocato l'ultima carta pagante prende tutto il mazzetto, lo mette sotto le sue carte e riparte.
5. Chi deve giocare e non ha più carte resta in camicia. Vince chi si prende tutte le carte.

Dettagli che il gioco rispetta: il mazzo viene tagliato prima di distribuire, le carte avanzate vanno ai primi giocatori dopo il mazziere, il mazziere cambia a ogni partita, e se chi paga finisce le carte il mazzetto va comunque a chi riscuote.

### Varianti per la stanza

Chi crea la stanza le sceglie prima di distribuire:

| Variante | Come funziona |
| --- | --- |
| Schiaffo siciliano | Due carte dello stesso valore una sopra l'altra: chi batte per primo prende il mazzetto. Si batte toccando il mazzetto al centro o il tavolo, oppure con il pulsante. Chi batte a vuoto paga una carta. |
| Ritmo | Libero, 6 secondi, oppure calabrese (2,5 secondi): allo scadere la carta parte da sola. |
| Mazzi | 1, 2 o 3 mazzi uniti (40, 80, 120 carte), come nella Super Camicia valtellinese. |
| Penitenza | Alla veneta: a fine partita chi perde vede la sua camicia stracciata. |

Lo schiaffo è giusto anche con connessioni diverse: vince chi ha il riflesso più rapido misurato sul proprio dispositivo, non chi ha la rete più veloce.

### La partita infinita

Esiste una disposizione delle carte con cui la partita non finisce mai: è stata trovata nel 2017 ed era un problema aperto della matematica dei giochi. Se capita, il gioco se ne accorge e dichiara la patta.

## Come giocare online

1. Apri il sito, scrivi il tuo nome e tocca **Crea una stanza**.
2. Con **Invita gli amici** manda il link nel gruppo, oppure detta il codice.
3. Quando ci siete tutti, scegli le regole e tocca **Distribuisci le carte**.

Comandi:

- **Girare la carta**: tocca il tuo mazzetto, in basso (sul computer anche Spazio).
- **Schiaffo**: tocca il mazzetto al centro o un punto qualsiasi del tavolo, oppure il pulsante con la mano (sul computer B). La tua fila in basso non batte: toccare il tuo mazzetto gira sempre la carta.
- **Sfottò**: il pulsante con la faccina.

Da sapere:

- **Il tavolo vive sul server**, non sul telefono di nessuno: se chi ha creato la stanza risponde a un messaggio o perde la linea, la partita va avanti.
- Chi perde la connessione si ricollega da solo; nel frattempo le sue carte giocano da sole. Riaprendo lo stesso link si rientra al proprio posto.
- Se chi ha creato la stanza esce dal menu, il ruolo passa a un altro giocatore collegato e la stanza resta aperta; si chiude solo quando esce l'ultimo. Se chi ha creato la stanza resta scollegato per più di un minuto, il ruolo passa da solo.
- Chi entra a partita iniziata guarda e gioca dalla partita successiva.

## Pubblicare il gioco

Il sito e le stanze stanno insieme su [Cloudflare](https://www.cloudflare.com), con il piano gratuito: il sito è servito come file statici e ogni stanza è un [Durable Object](https://developers.cloudflare.com/durable-objects/), una piccola istanza dedicata a un codice a cui i telefoni si collegano via WebSocket.

1. Crea un account Cloudflare gratuito (senza carta di credito).
2. Dalla cartella del progetto, la prima volta: `npx wrangler login`.
3. Per pubblicare: `npm run deploy`. Il gioco va online su `https://straccia-camicia.<tuo-sottodominio>.workers.dev`.

Senza metodo di pagamento non può partire nessun addebito: se un giorno si superano i [limiti gratuiti](https://developers.cloudflare.com/durable-objects/platform/pricing/), le nuove stanze non si aprono fino al giorno dopo.

### Statistiche (solo admin)

Su `/admin` c'è una dashboard con le partite giocate nel mondo: stanze create, partite iniziate e finite, giocatori, varianti scelte, durata, andamento nel tempo e Paesi. I conteggi stanno in un Durable Object contatore (`StatsDO`), sempre nel piano gratuito.

La dashboard è spenta finché non imposti un segreto lungo almeno 24 caratteri:

```sh
openssl rand -base64 32 | npx wrangler secret put ADMIN_TOKEN
```

Poi apri `https://<il-tuo-sito>/admin` e incolla lo stesso valore. Il token non sta mai nel codice; nel browser resta solo nella scheda aperta.

## Privacy

Il gioco non chiede account e non usa cookie né tracker: nome, mazzo e avatar restano nel tuo browser. Per le statistiche il server salva solo conteggi anonimi per giorno e per Paese (stimato da Cloudflare): nessun IP, nome, codice stanza o identificativo del giocatore.

## Com'è fatto

JavaScript puro, senza framework, compilato con [Vite](https://vite.dev). Font e librerie fanno parte del progetto, quindi nulla viene scaricato da siti esterni. Napoletane e piacentine sono immagini WebP leggere (circa 30 KB a carta) in [`public/carte/`](public/carte); lo stile moderno è disegnato in SVG e i suoni sono sintetizzati al volo.

| File | Cosa contiene |
| --- | --- |
| [`js/engine.js`](js/engine.js) | Le regole del gioco, senza grafica |
| [`js/room.js`](js/room.js) | La stanza: turni, timer, schiaffi, classifica (gira sul server; nella prova contro il computer, sul telefono) |
| [`server/stats.js`](server/stats.js) | Le statistiche anonime e l'accesso admin |
| [`server/admin-page.js`](server/admin-page.js) | La pagina della dashboard `/admin` |
| [`js/net.js`](js/net.js) | Il collegamento alla stanza via WebSocket, con ricollegamento automatico |
| [`server/hub.js`](server/hub.js) | La stanza sul server: collega i giocatori alla partita |
| [`server/worker.js`](server/worker.js) | Il server su Cloudflare: sito, stanze e contatore delle statistiche (Durable Objects) |
| [`server/vite-plugin.js`](server/vite-plugin.js) | Le stesse stanze in locale, dentro Vite, per lo sviluppo |
| [`js/cards.js`](js/cards.js) | Le carte nei tre stili: immagini vere e carte moderne in SVG |
| [`js/avatars.js`](js/avatars.js) | Gli avatar: disegni in SVG ed emoji |
| [`js/i18n.js`](js/i18n.js) | I testi in italiano e inglese |
| [`js/main.js`](js/main.js) | L'interfaccia |
| [`js/audio.js`](js/audio.js) | Suoni e vibrazione |

La stanza sul server fa da arbitro: tiene lo stato della partita e manda a ognuno solo quello che può vedere, quindi nessuno può sbirciare le carte coperte né barare.

### Sviluppo

Serve Node.js 20.19 o più recente.

```sh
npm install                       # la prima volta
npm run dev                       # gioco e stanze su http://localhost:5173, si aggiorna a ogni modifica
npm run build                     # versione da pubblicare, nella cartella dist/
npm run preview                   # prova la versione compilata
```

Con `npm run dev` il gioco è raggiungibile anche dal telefono sulla stessa rete Wi-Fi: Vite stampa l'indirizzo da aprire.

In sviluppo non serve Cloudflare: le stanze girano dentro Vite con lo stesso codice del server. Per provare proprio il server Cloudflare in locale, dashboard compresa: scrivi `ADMIN_TOKEN=<un valore di prova lungo>` nel file `.dev.vars` (escluso da git), poi `npm run build && npx wrangler dev`.

### Test

```sh
npm test                                  # regole, stanza, server, collegamento e statistiche (serve solo Node.js)
npm run build && STRACCIA_TEST=1 npx vite preview --port 8765 &   # poi, in un altro terminale:
npm run test:e2e                          # partita a 3 dispositivi nel browser (Playwright per Python)
```

Playwright per Python si installa una volta con `pip install playwright && python3 -m playwright install chromium` (oppure, senza toccare il sistema: `uv run --with playwright python tests/e2e_multi.py`).

I test delle regole giocano 2000 partite casuali con 2–6 giocatori e 1–3 mazzi controllando che non si perda nessuna carta, e verificano che la partita infinita del 2017 venga riconosciuta. I test delle statistiche controllano che non si salvi nessun dato personale e che la dashboard risponda solo con il token giusto. Il test nel browser simula tre telefoni (anche in lingue diverse) che entrano nella stessa stanza, giocano, si mandano sfottò, si schiaffano dal pulsante e dal tavolo, perdono la linea e si ricollegano da soli, e si passano il ruolo di host uscendo.

## Crediti

- Regole e varianti dalla voce [Straccia camicia](https://it.wikipedia.org/wiki/Straccia_camicia) di Wikipedia.
- La partita infinita è quella trovata con [drago-96/cavacamisa](https://github.com/drago-96/cavacamisa).
- Carte napoletane: scansioni di un mazzo Dal Negro di Trocche100; carte piacentine: scansione di Florixc. Entrambe da Wikimedia Commons, di pubblico dominio. Dettagli in [`public/carte/CREDITI.md`](public/carte/CREDITI.md).

## Licenza

[MIT](LICENSE): puoi usarlo, modificarlo e condividerlo liberamente.
