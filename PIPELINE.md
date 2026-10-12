# Multi-Agent Workflow Pipeline (Orca + Gemini Flash + Claude Code)

## Stage 1: Scouting & Analysis (Gemini Flash)
- **Goal:** Explore codebase, pinpoint targets, and generate an actionable `plan.md`.
- **Constraint:** Strictly read-only; never modify production source code.
- **Prompt:**
  "Act as Scout. Analyze the codebase to implement/fix: [TASK].
   Identify:
   1. Target files and exact line ranges.
   2. Required dependencies or configuration updates (if any).
   3. Proposed logic, edge cases, and architectural caveats.
   4. Exact verification commands (e.g. npm test, npm run build, npm run cap:sync).
   Write a concise implementation guide strictly to `plan.md` (keep it under 50 lines)."

## Stage 2: Handoff
1. Ensure `plan.md` is strictly under 50 lines.
2. Commit `plan.md` in the scout worktree or copy it into Claude's task worktree.
3. In Claude Code's session, run `/clear` to reset the context window before loading the plan.

## Stage 3: Surgical Implementation (Claude Code)
- **Goal:** Execute isolated modifications, validate test suite, and keep tracking up to date.
- **Constraint:** Modify ONLY files explicitly listed in `plan.md` plus `TASKS.md` at completion. Do not run repository-wide scans.
- **Prompt:**
  "Read `plan.md`. Install any required dependencies first.
   Implement the changes strictly in the specified target files.
   Run tests and verification commands: [npm test && npm run build / npm run cap:sync].
   Once all checks are green, update `TASKS.md` by checking off completed items.
   Do not commit yet. Output only a summary of modified files and test results."

## Stage 4: Review, Merge & Cleanup
1. Inspect the visual diff in Orca (verifying both code changes and `TASKS.md`).
2. Commit changes inside the task worktree.
3. **Merge back to main:**
   - Via Orca UI: click 'Merge'.
   - Via CLI: navigate to the **root** project directory (where `main` is checked out) and run:
     `git merge <task-branch> && git push origin main`
4. Synchronize dependencies in the root folder if new packages were introduced: `npm install`.
5. Remove the task worktree: `git worktree remove <worktree-path>`.
