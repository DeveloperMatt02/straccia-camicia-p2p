# Pipeline Orca — parallela, a basso costo di token

## Principio
Un task = un worktree Orca = una sessione Claude Code. Dentro il task, i subagent fanno il lavoro pesante su contesti separati: nel thread principale arrivano solo riassunti brevi.

## Ruoli (`.claude/agents/`)
| Agente | Modello | Tool | Output |
|---|---|---|---|
| scout | haiku | Read/Grep/Glob | ≤30 righe: file:riga, rischi |
| planner | opus | Read/Grep/Glob + Context7 | `.task/plan.md` ≤40 righe |
| coder | sonnet | Edit/Write/Bash + Context7 | diff mirati, riepilogo ≤10 righe |
| tester | sonnet | Bash/Edit(tests/) | esito test/build, solo errori |
| designer | sonnet | Edit/Bash/Skill | UI via Impeccable |

## Fasi di `/task <cosa>`
1. Leggi `STATO.md`. 2. Scout in parallelo (1 per area, max 3, in UN solo messaggio). 3. Planner scrive il piano; **mostralo e aspetta l'OK** (salta con `--auto`). 4. Coder esegue solo i file del piano. 5. Tester (e designer se c'è UI) in parallelo. 6. `/stato` aggiorna `STATO.md`. Nessun commit automatico.

## Parallelismo tra worktree
- Un task per worktree Orca; avvia in parallelo solo task con file disgiunti.
- Punti caldi: `js/main.js`, `css/style.css`, `js/i18n.js`. Un solo task alla volta li modifica in profondità; per i18n aggiungi chiavi in blocco a fine sezione.
- Gruppi indipendenti tipici: `server/` + `js/room.js` (backend) · `android/` + Capacitor · UI (`css/`, `js/main.js`) · `tests/`.
- Merge dal task più piccolo; prima `git rebase main` nel worktree; dopo il merge `git worktree remove`.
- Nuovo worktree: `orca.yaml` condivide `node_modules` con il checkout principale (symlink), niente reinstallazione. Cambi di dipendenze solo dal checkout principale. `scripts/orca-setup.sh` resta come ripiego manuale.

## Verifica
`npm test` (5 suite Node, 65 test) e `npm run build` sempre; l'e2e a tre telefoni (`npm run test:e2e`, comandi in `STATO.md`) quando cambiano rete, stanza, server o il tavolo.

## Regola dei costi
Scout/test su modello piccolo; opus solo per il piano; `/clear` tra un task e l'altro; mai ricaricare file già riassunti; piani e riepiloghi con limite di righe.
