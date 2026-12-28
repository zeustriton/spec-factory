# Tasks: v0.7.0 Developer Polish & Hardening

**Change ID**: `v0-7-0-polish-and-hardening`

## Task Groups
- [x] Add transactional conflict preflight in `src/fs/writer.ts` and defer `specs/`/`changes/` mkdir in `src/cli/commands/init.ts` (plus accurate conflict header message).
- [x] Add 1-line template hint in `src/cli/commands/new-change.ts`.
- [x] Update pinned `pre-commit` revs (`gitleaks v8.30.1`, `semgrep/pre-commit v1.190.0`) in `src/adapters/render.ts`.
- [x] Surface sanitized, truncated `stderr` on `osv-scanner` failures in `src/cli/commands/check-gate.ts`.
- [x] Apply the 4 `v0.6.2` QA hardening fixes in `src/core/platform.ts` and log `getInstallHintForPlatform(spec)` in `src/cli/commands/bootstrap.ts`.
- [x] Add SHA-pinned `gitleaks` job and strict frontmatter/header `status: draft` skip check in `.github/workflows/ci.yml`.
- [x] Add `tests/integration/v070.test.ts` (including `v0.6.2` edge probes) and update `v061.test.ts` semver check.
- [x] Bump `package.json` to `0.7.0` and update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.
- [x] Verify `typecheck`, `build`, `npm test`, `validate`, `npm audit --omit=dev`, `gitleaks`, fresh `sf-verifier-qa` `PASS` (after blocking regex fix), and `check-gate` `12/12`.
