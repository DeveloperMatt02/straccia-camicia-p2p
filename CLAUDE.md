# Straccia Camicia — regole agente

Vanilla JS + Vite 8, Cloudflare Worker/DO, Capacitor Android. UI e commenti in italiano (i18n it/en in `js/i18n.js`).

## Contesto (economia di token)
- Parti SEMPRE da `STATO.md` (mappa, comandi, aperto). Non esplorare il repo se basta quello.
- Mai leggere: `node_modules/`, `dist/`, `android/**/build`, `public/carte/`, `package-lock.json`, `docs/archivio/`.
- File grandi (`js/main.js` ~1000 righe): `Grep` per trovare, poi `Read` con offset/limit. Niente riscritture intere: diff mirati.
- Il piano del task sta in `.task/plan.md` (gitignored, per worktree, max 40 righe). Se non esiste e il task non è banale, crealo con l'agente `planner`.

## Flusso (`/task <cosa>`, dettagli in `PIPELINE.md`)
scout (paralleli, haiku) → planner (opus) → OK utente → coder (sonnet) → tester + designer in parallelo → aggiorna `STATO.md`.

## Context7 (docs aggiornate)
Usalo per API di librerie/servizi esterni, non per la logica del progetto. Un solo concetto per query, max 3 chiamate per domanda. ID già risolti, salta `resolve-library-id`:
- Vite: `/vitejs/vite` (v8: `/vitejs/vite/v8.0.10`)
- Capacitor: `/websites/capacitorjs` · plugin ufficiali: `/ionic-team/capacitor-plugins`
- Cloudflare Workers / Durable Objects: `/llmstxt/developers_cloudflare_workers_llms-full_txt` · wrangler: `/cloudflare/workers-sdk`

## UI
Per modifiche visive usa l'agente `designer` (Impeccable: `/impeccable critique|audit|polish <target>`). Contesto di prodotto in `PRODUCT.md`: non esiste ancora, si crea con `/impeccable init`.

## Verifica
`npm test && npm run build` (5 suite Node, comprese le statistiche di `server/stats.js`). Se tocchi `js/net.js`, `js/room.js`, `server/` o il tavolo in `js/main.js`: anche `npm run test:e2e` (preview con `STRACCIA_TEST=1`, Playwright per Python, vedi `STATO.md`). Dashboard `/admin` in locale: `.dev.vars` + `npx wrangler dev`.

## Vincoli
- Commit solo a nome `Matteo Trossi <matteo.trossi@mail.polimi.it>`, nessuna riga Co-Authored-By/attribuzione AI (né nei commit né nelle PR). Non committare né fare push se non richiesto.
- Nessuna spesa/deploy senza approvazione esplicita. Chiedi prima di modifiche non concordate.
- Shell zsh su Fedora: attenzione a `!` tra virgolette doppie.
