# Tasks: v1.0.0 Public npm Release Preparation

**Change ID**: `v1-0-0-npm-release`

## Task Groups
- [x] Update `package.json` (`1.0.0`, `repository`, `homepage`, `bugs`, `publishConfig`, `files`, `prepublishOnly`).
- [x] Set `"newLine": "lf"` in `tsconfig.json`.
- [x] Add `.github/workflows/release.yml` (tag-triggered `v*`, SHA-pinned actions, provenance, tag==version guard).
- [x] Add `tests/integration/v100.test.ts` (4 AAA tests).
- [x] Update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.
- [x] Run `npm pack --dry-run` + real tarball install smoke test outside repo (`spec-factory-1.0.0.tgz`, `71.8 kB`, `113` files).
- [x] Pass `typecheck`, `build`, `npm test` (14/14, 85/85), `validate`, `npm audit --omit=dev`, `gitleaks`, fresh `sf-verifier-qa` `PASS`, and `check-gate` `12/12`.
