# Tasks: Upstream SDD Engine Orchestrator (v0.4)

- [x] 1.1 Create `src/core/engines.ts` declarative registry (SDD engines + security/perf scanners).
- [x] 1.2 Upgrade `src/cli/commands/doctor.ts` to group checks and show install hints.
- [x] 1.3 Implement `src/cli/commands/bootstrap.ts` (safe preview default, `--apply`, `--json`).
- [x] 1.4 Implement `src/cli/commands/delegate.ts` (allowlisted, zero shell interpolation).
- [x] 1.5 Wire `bootstrap` and `delegate` into `src/cli/index.ts`.
- [x] 1.6 Add AAA tests in `tests/integration/orchestrator.test.ts` — verify: `npm test` passes.
- [x] 2.1 Write `handoff.md`, run fresh `sf-verifier-qa` subagent → `qa-report.md` (`PASS`).
- [x] 2.2 Complete `security-checklist.md` (`APPROVED`), pass `check-gate`, `npm audit --omit=dev`, `gitleaks`, and push to GitHub.
