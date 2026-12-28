# Session Handoff

**Change / Feature**: `v0-4-upstream-orchestrator`
**From Role**: `builder`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `main` (repo root)
**Status**: `Ready for QA`

## Summary of Changes
- `src/core/engines.ts` — declarative registry for upstream SDD engines (`specify`, `openspec`, `bmad-method`), MCP codebase intelligence (`codebase-memory-mcp`), and security/perf scanners (`gitleaks`, `semgrep`, `k6`).
- `src/cli/commands/doctor.ts` — grouped status report (*Runtime*, *Upstream SDD Engines*, *MCP & Codebase Intelligence*, *AI Coding Harnesses*, *Security & Perf Scanners*) with official install hints for missing tools.
- `src/cli/commands/bootstrap.ts` — non-destructive prerequisite report by default (exit `2` when missing, exit `0` when all present); runs install commands only with explicit `--apply` (`LLM06`).
- `src/cli/commands/delegate.ts` — allowlisted argument-array invocation (`shell: false`, `A05:2025`) of real upstream CLIs (`specify`, `openspec`, `bmad-method`).
- `src/cli/index.ts` — registered `bootstrap` and `delegate`.
- `tests/integration/orchestrator.test.ts` — 6 AAA tests covering registry (incl. `codebase-memory-mcp`), `bootstrap`, and `delegate`.

## Exact Next Step
In a fresh `sf-verifier-qa` session, independently run `npm run typecheck && npm run build && npm test && npm audit --omit=dev && node dist/cli/index.js doctor`, confirm **40/40 tests passing** and `codebase-memory-mcp` detected, and write `changes/v0-4-upstream-orchestrator/qa-report.md` with your real session ID and verdict `PASS` or `FAIL`.
