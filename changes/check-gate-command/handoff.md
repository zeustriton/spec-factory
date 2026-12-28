# Session Handoff

**Change / Feature**: `check-gate-command`
**From Role**: `builder`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `main` (repo root)
**Status**: `Ready for QA`

## Summary of Changes
- `src/cli/commands/check-gate.ts` — implements `evaluateGate` and `runCheckGate` enforcing `spec.md`/`delta-spec.md`, `plan.md`, `tasks.md`, `handoff.md`, `qa-report.md` (`PASS` + distinct `Reviewer Session`), and `security-checklist.md` (`APPROVED` + zero `[!]` blockers).
- `src/cli/index.ts` — registers `spec-factory check-gate <path>` (`--json`).
- `tests/integration/check-gate.test.ts` — 5 AAA tests (happy path, missing dir, missing artifacts, `FAIL`/same-session QA, `[!]` blocking security item).
- `.github/workflows/ci.yml` — SHA-pinned GitHub Actions CI (`permissions: contents: read`) running `npm ci`, `typecheck`, `build`, `test`, `validate`, and `check-gate` on all `changes/*/`.
- `.gitignore` — anchored `/HANDOFF.md` to root only so `changes/*/handoff.md` is tracked for CI.

## Commands Executed & Real Output
- `npm run typecheck && npm run build && npm test && node dist/cli/index.js validate` → exit `0`, **6/6 test files, 32/32 tests passing**.

## Edge Cases Covered
- Non-existent target directory fails closed (`exit 1`).
- Placeholder `Reviewer Session` or matching `builder` fails closed.
- `[!]` blocking security marker fails closed even if `APPROVED` appears in the file.

## Exact Next Step
In a fresh `verifier-qa` session, independently run `npm run typecheck && npm run build && npm test`, test `node dist/cli/index.js check-gate` on both a passing fixture and a failing fixture (missing files / `FAIL`), inspect `.github/workflows/ci.yml`, and write `changes/check-gate-command/qa-report.md` with verdict `PASS` or `FAIL` and a distinct non-placeholder **`Reviewer Session`**.
