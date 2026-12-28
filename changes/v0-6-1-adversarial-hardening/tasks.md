# Tasks: v0.6.1 Adversarial Audit Hardening & Green CI

- [x] 1.1 Fix `check-gate.ts` (strict verdicts, unchecked checklist items, `Builder Session`, placeholders) and `core/templates/handoff.md`.
- [x] 1.2 Fix `managed-block.ts`, managed-block hashing (`writer.ts`, `validate.ts`), `withHooks` persistence (`fingerprint.ts`, `init.ts`, `sync.ts`), and `delegate` passthrough (`index.ts`).
- [x] 1.3 Update `.semgrepignore` in `render.ts`, bump `package.json` to `0.6.1`, fix `README.md` / `docs/es/README.md` / `CHANGELOG.md`, and upgrade `.github/workflows/ci.yml`.
- [x] 1.4 Add AAA tests in `tests/integration/v061.test.ts` and verify `typecheck`, `build`, `test`, `validate`, `npm audit --omit=dev`.
- [x] 2.1 Write `handoff.md`, run fresh `sf-verifier-qa` → `qa-report.md` (`PASS`).
- [x] 2.2 Complete `security-checklist.md` (`APPROVED`), pass `check-gate`, `gitleaks`, commit (including `.spec-factory/templates/handoff.md`), and push to GitHub.
