---
description: Esegue la pipeline completa (scout, piano, codice, test) per un task
argument-hint: <descrizione del task> [--auto]
---
Task: $ARGUMENTS

Segui questo flusso e tieni nel thread principale solo riassunti brevi:
1. Leggi `STATO.md` (non esplorare altro).
2. Lancia gli agenti `scout` IN PARALLELO nello stesso messaggio (1 per area rilevante, massimo 3) con un'area precisa ciascuno.
3. Chiama `planner` passandogli la richiesta e i riassunti degli scout. Mostrami il piano di `.task/plan.md` e ASPETTA il mio OK, salvo che gli argomenti contengano `--auto`.
4. Chiama `coder` (se il piano ha gruppi di file indipendenti, un coder per gruppo in parallelo).
5. Quando ha finito, lancia IN PARALLELO `tester` e, se c'è UI, `designer`.
6. Se tutto è verde, esegui `/stato`. Non committare. Chiudi con un riepilogo di massimo 8 righe.
