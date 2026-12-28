# Tasks: `new-change <slug>` Command

## 1. Implementation & Integration Tests
- [x] 1.1 Implement `validateChangeSlug` and `runNewChange` in `src/cli/commands/new-change.ts` reusing `loadCore()` and `applyPlannedFiles()` — verify: `npm run typecheck` passes.
- [x] 1.2 Wire `new-change <slug>` (`--skip-specs`, `--dry-run`, `--force`, `--json`) into `src/cli/index.ts` — verify: `npm run build` passes.
- [x] 1.3 Write AAA integration tests in `tests/integration/new-change.test.ts` covering happy path, `--skip-specs`, `--dry-run`, conflict protection, and path-traversal rejection — verify: `npm test` passes.

## 2. Independent Verification & Security Gate
- [x] 2.1 Write `changes/new-change-command/handoff.md` with executed commands and results.
- [x] 2.2 Run a **fresh `verifier-qa` subagent session** → `changes/new-change-command/qa-report.md` (`PASS`).
- [x] 2.3 Run `security-release` check → `changes/new-change-command/security-checklist.md` (`APPROVED`) + `gitleaks`.
