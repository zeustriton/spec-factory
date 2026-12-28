# Plan: v0.6.0 Auto .NET Detection, Multi-Stack Gate & Public Docs

1. Add `detectDotnetProject(targetDir)` and `{ isDotnet?: boolean }` support to `renderManagedGuide()` in `src/adapters/render.ts`.
2. Pass `{ isDotnet: detectDotnetProject(targetDir) }` in all 5 adapters (`claude`, `codex`, `opencode`, `orca`, `cursor`).
3. Update `src/cli/commands/check-gate.ts`:
   - Accept `**Reviewer Session**:` and `**Reviewer Session ID**:`.
   - Add `runOsvScannerCheck(projectRoot)` (uses `shell: false`, 30s timeout; skips cleanly if `osv-scanner` is not installed).
4. Bump `package.json` to `0.6.0`, add `CHANGELOG.md`, and update `README.md` and `docs/es/README.md`.
5. Add focused AAA tests in `tests/integration/v06.test.ts`.
6. Run `typecheck`, `build`, `test`, `npm audit --omit=dev`, fresh independent `sf-verifier-qa`, `security-checklist.md`, `check-gate`, `gitleaks`, commit, and push to `origin main`.
