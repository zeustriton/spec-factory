# Tasks: <Feature / Change>

> **Rules**: Order by dependency. Every task group lands **its own tests and docs** (do not defer testing to the end). State how completion is verified inside each checkbox.

## 1. Setup & Contracts
- [ ] 1.1 `<task>` — verify: `<command or observable result>`

## 2. Core Implementation & Tests
- [ ] 2.1 `<task>` — verify: `<test passes>`
- [ ] 2.2 `<task>` — verify: `<test passes>`

## 3. Independent Verification & Security Gate
- [ ] 3.1 Write `handoff.md` with executed commands and results.
- [ ] 3.2 Run independent `verifier-qa` session → `qa-report.md` (`PASS`).
- [ ] 3.3 Run `security-release` session → `security-checklist.md` (`APPROVED`).
