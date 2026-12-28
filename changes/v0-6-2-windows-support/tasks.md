# Tasks: v0.6.2 Full Cross-Platform Support

**Change ID**: `v0-6-2-windows-support`

## Task Groups
- [x] Create `src/core/platform.ts` with safe Windows `.cmd` / `npm-cli.js` resolution and `spawnCrossPlatform`.
- [x] Update `src/core/engines.ts` with OS-aware `installHints`, `getInstallHintForPlatform`, optional `installArgs`, and clean `MCP_TOOLS`.
- [x] Update `check-gate.ts`, `bootstrap.ts`, `delegate.ts`, and `doctor.ts` to use `spawnCrossPlatform` and `getInstallHintForPlatform`.
- [x] Normalize CRLF → LF in `src/fs/fingerprint.ts` (`sha256`) and `src/fs/writer.ts` (managed-block comparison).
- [x] Add `windows-latest` to `.github/workflows/ci.yml` (`os: [ubuntu-latest, windows-latest]`, `shell: bash` for gate loop).
- [x] Add `tests/integration/v062.test.ts` and update `tests/integration/v061.test.ts` version assertion.
- [x] Bump `package.json` to `0.6.2` and update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.
- [x] Pass `typecheck`, `build`, `npm test`, `validate`, `npm audit --omit=dev`, `gitleaks`, independent `sf-verifier-qa` `PASS`, and `check-gate`.
