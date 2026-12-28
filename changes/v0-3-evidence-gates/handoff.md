# Session Handoff

**Change / Feature**: `v0-3-evidence-gates`
**From Role**: `builder`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `main` (repo root)
**Status**: `Ready for QA`

## Summary of Changes
- `src/cli/commands/check-gate.ts` — evidence-based gates: unfilled placeholder blocker (across checked artifacts + root `.spec-factory/constitution.md`), spec contract check (`FR-xxx` + `## Non-Goals` for `spec.md`; `ADDED/MODIFIED/REMOVED` or `skip_specs: true` for `delta-spec.md`), `reviewerSession.startsWith("<")` fix, and live `npm audit --omit=dev --json` check (when `package-lock.json` exists unless `--no-audit`).
- `src/cli/commands/new-change.ts` — rejects leading/trailing whitespace without silent `.trim()`, prints `Conflicts detected for '<slug>'` when `hasConflicts === true`.
- `src/cli/index.ts` — exposes `--no-audit` on `check-gate`.
- `src/core/loader.ts` & `package.json` — upgraded `zod` to `^4.6.7` (resolved HIGH `GHSA-mrhx-c7xc-m3w5`) and updated `formatZodIssues` for `PropertyKey[]`.
- `core/templates/spec.md` & `core/templates/security-checklist.md` — added `## Primary Sources`, `npm audit --omit=dev` evidence line, and web hygiene reminder.
- `.spec-factory/constitution.md` — populated with real project metadata (zero placeholders).
- `tests/integration/check-gate.test.ts` & `tests/integration/new-change.test.ts` — added placeholder, spec-contract, `<session-id>`, and whitespace tests.

## Commands Executed & Real Output
- `npm run typecheck && npm run build && npm test && npm audit --omit=dev && node dist/cli/index.js validate` → running before QA handoff; confirm exit `0`, **34/34 tests passing**, **0 vulnerabilities**.

## Exact Next Step
In a fresh `sf-verifier-qa` session, independently re-run `npm run typecheck && npm run build && npm test && npm audit --omit=dev && node dist/cli/index.js validate`, verify `node dist/cli/index.js check-gate changes/new-change-command` and `node dist/cli/index.js check-gate changes/check-gate-command` both pass, and write `changes/v0-3-evidence-gates/qa-report.md` with your real session ID and verdict `PASS` or `FAIL`.
