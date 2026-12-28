# Session Handoff

**Change / Feature**: `new-change-command`
**From Role**: `builder`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `main` (repo root)
**Status**: `Ready for QA`

## Summary of Changes
- `src/cli/commands/new-change.ts` — implements `validateChangeSlug` (allowlist `/^[a-z0-9][a-z0-9-]{0,63}$/`) and `runNewChange` reusing `loadCore()` and `applyPlannedFiles()`.
- `src/cli/index.ts` — registers `spec-factory new-change <slug>` with `--skip-specs`, `--dry-run`, `--force`, `--json`.
- `tests/integration/new-change.test.ts` — 6 AAA tests (valid/invalid slugs, path traversal rejection, scaffold happy path, `--skip-specs`, `--dry-run`, conflict code `2` + `--force`).

## Commands Executed & Real Output
- `npm run typecheck && npm run build && npm test` → exit `0`, **5/5 test files, 27/27 tests passing**.

## Edge Cases Covered
- `../evil`, `../../etc/passwd`, `foo/bar`, `BadSlug`, spaces, `-leading-hyphen`, empty string, >64 chars.
- Existing `changes/<slug>/delta-spec.md` preserved without `--force` (exit code `2`).
- Zero writes on `--dry-run`.

## Known Risks / Open Questions
- None identified by builder. Independent QA should verify CLI flag wiring end-to-end (`node dist/cli/index.js new-change ...`) and check every `WHEN/THEN` scenario in `delta-spec.md`.

## Exact Next Step
In a fresh `verifier-qa` session, read `changes/new-change-command/delta-spec.md` and this `handoff.md`, re-run checks independently (do NOT modify production code), and write `changes/new-change-command/qa-report.md` with verdict `PASS` or `FAIL`.
