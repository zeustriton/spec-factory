# Tasks: `check-gate <path>` Command

## 1. Implementation & Integration Tests
- [x] 1.1 Implement `evaluateGate` and `runCheckGate` in `src/cli/commands/check-gate.ts` — verify: `npm run typecheck` passes.
- [x] 1.2 Wire `check-gate <path>` (`--json`) into `src/cli/index.ts` — verify: `npm run build` passes.
- [x] 1.3 Write AAA tests in `tests/integration/check-gate.test.ts` (happy path, missing files, `FAIL` QA, same reviewer session, `[!]` blocking security item, missing dir) — verify: `npm test` passes.

## 2. CI Enforcement
- [x] 2.1 Create `.github/workflows/ci.yml` with `permissions: contents: read`, running `npm run build`, `npm test`, `validate`, and `check-gate` on `changes/check-gate-command`.

## 3. Independent Verification & Security Gate
- [x] 3.1 Write `changes/check-gate-command/handoff.md`.
- [x] 3.2 Run a **fresh `verifier-qa` subagent session** → `changes/check-gate-command/qa-report.md` (`PASS`).
- [x] 3.3 Run `security-release` → `changes/check-gate-command/security-checklist.md` (`APPROVED`) + `gitleaks`.
- [x] 3.4 Run `node dist/cli/index.js check-gate changes/check-gate-command` → exit `0`.
