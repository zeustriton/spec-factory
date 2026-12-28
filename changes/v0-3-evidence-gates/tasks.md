# Tasks: Evidence-Based Gates (v0.3)

- [x] 1.1 Harden `src/cli/commands/check-gate.ts` (placeholders, spec contract, `startsWith("<")`, live `npm audit --omit=dev --json`).
- [x] 1.2 Fix `src/cli/commands/new-change.ts` (no silent `.trim()`, accurate conflict header).
- [x] 1.3 Wire `--no-audit` into `src/cli/index.ts`.
- [x] 1.4 Update `core/templates/spec.md` (`## Primary Sources`) and `core/templates/security-checklist.md` (`npm audit` evidence + web hygiene note).
- [x] 1.5 Add unit/integration tests for placeholders, spec contract, `--json` contracts, and `new-change` fixes.
- [x] 2.1 Write `handoff.md`, run fresh `sf-verifier-qa` subagent → `qa-report.md` (`PASS`).
- [x] 2.2 Complete `security-checklist.md` (`APPROVED`), run `check-gate`, `npm audit --omit=dev`, `gitleaks`, and push to GitHub.
