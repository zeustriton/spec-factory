# Tasks: v0.5 Security Hooks & Token Optimization

- [x] 1.1 Update `src/core/engines.ts` with `semgrep-mcp`, `pre-commit`, `osv-scanner`, and `trivy`.
- [x] 1.2 Add `renderSecurityHookFiles()` and optimize `renderManagedGuide()` in `src/adapters/render.ts`.
- [x] 1.3 Wire `--with-hooks` in `src/cli/commands/init.ts` and `src/cli/index.ts`.
- [x] 1.4 Add concise `OWASP API Security` + `AISVS` references to `core/templates/security-checklist.md`.
- [x] 1.5 Add AAA tests in `tests/integration/v05.test.ts` and verify `npm test` green.
- [x] 2.1 Write `handoff.md`, run fresh `sf-verifier-qa` → `qa-report.md` (`PASS`).
- [x] 2.2 Complete `security-checklist.md` (`APPROVED`), pass `check-gate`, `gitleaks`, and push to GitHub.
