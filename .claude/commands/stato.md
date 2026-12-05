---
description: Aggiorna STATO.md dopo un task (compatto, max 60 righe)
model: haiku
---
Aggiorna `STATO.md` in modo chirurgico (Edit, non riscrivere): leggi `.task/plan.md` se esiste, `git log --oneline -n 10` e `git diff --stat`. Aggiorna la riga di snapshot (data e hash), sposta in "Fatto" ciò che è completato e verificato, aggiorna "Aperto", correggi la mappa se file o righe sono cambiati molto. Non aggiungere cronologia. Mantieni il file sotto le 60 righe. Poi cancella `.task/plan.md`.
