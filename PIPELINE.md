# Multi-Agent Workflow Pipeline

## Stage 1: Scouting & Analysis (Gemini Flash)
- **Goal:** Traverse codebase, locate relevant logic, generate `plan.md`.
- **Constraint:** Do not touch or modify production source code.
- **Prompt:**
  "Act as Scout. Analyze the codebase to implement/fix: [TASK].
   Identify:
   1. Target files and line ranges
   2. Suggested logical approach
   3. Edge cases and test scenarios
   Write a concise implementation guide strictly to `plan.md`."

## Stage 2: Handoff
1. Ensure `plan.md` is concise (under 40–50 lines).
2. Commit `plan.md` in Gemini's worktree or drag it into Claude's worktree.

## Stage 3: Surgical Implementation (Claude Code)
- **Goal:** Clean code execution and testing.
- **Constraint:** Touch only files specified in `plan.md`. Do not perform wide repository scans.
- **Prompt:**
  "Read `plan.md`. Implement the changes, run the test suite, and ensure no regressions. Output only a summary of modified files."

## Stage 4: Review & Merge
1. Review the visual diff in Orca.
2. Merge the task branch into the main branch.
3. Clean up the task worktree.
