#!/usr/bin/env bash
# Setup di un nuovo worktree Orca: dipendenze e cartella del piano.
set -euo pipefail
[ -d node_modules ] || npm ci --prefer-offline --no-audit --no-fund
mkdir -p .task
