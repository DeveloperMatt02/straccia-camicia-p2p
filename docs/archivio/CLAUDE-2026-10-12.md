## Multi-Agent Operating Rules
- Role: Surgical Coder only.
- If `plan.md` exists, treat it as the single source of truth. Do not perform repository-wide searches or duplicate exploratory scans.
- Apply targeted diffs rather than rewriting entire files.
- Run tests and linters before reporting completion.
