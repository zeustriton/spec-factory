# Technical Plan: v0.7.0 Developer Polish & Hardening

**Change ID**: `v0-7-0-polish-and-hardening`
**Author Role**: `system-architect`

## Architecture & Minimal Changes
1. **`src/fs/writer.ts`:**
   - Perform a read-only conflict preflight pass over all `PlannedFile` entries when `!force`. If any conflict exists (and `!dryRun`), write **zero** files and return all entries with their planned action (`conflict` for conflicting files, `unchanged`/`create`/`update` previewed as non-mutating results or exact `conflict` details).
   - Keep `dryRun` completely read-only (already true).
2. **`src/cli/commands/init.ts`:**
   - Run `applyPlannedFiles` **before** creating `specs/` or `changes/` directories, and create those directories only when `!dryRun && !summary.hasConflicts`.
3. **`src/cli/commands/new-change.ts`:**
   - Print a single friendly hint line pointing to `.spec-factory/templates/qa-report.md` and `.spec-factory/templates/security-checklist.md` after creating a change (non-JSON, non-conflict).
4. **`src/adapters/render.ts`:**
   - Update `renderSecurityHookFiles()` revs to `gitleaks` `v8.30.1` and `semgrep/pre-commit` `v1.190.0`.
5. **`src/cli/commands/check-gate.ts`:**
   - Add `sanitizeStderrExcerpt(stderr, maxLen = 200)` (strip control chars, collapse whitespace, truncate) and append it to the `osv-scanner` unparseable-output failure message.
6. **`src/core/platform.ts`:**
   - Tighten `resolveNpmCliPath` to check `path.basename(npmExecPath).toLowerCase() === "npm-cli.js"`.
   - Fix `quoteCmdArg` for empty strings (`""`) and trailing backslashes (`\\`).
   - Use `realpathSync` in `resolveNodeShimScript` with drive-root-safe prefix check.
   - Allow `PATHEXT` fallback in `resolveExecutableOnPath` when a dotted command name has no exact file match.
7. **`src/cli/commands/bootstrap.ts`:**
   - Log `getInstallHintForPlatform(spec)` during `--apply`.
8. **`.github/workflows/ci.yml`:**
   - Add dedicated `gitleaks` job pinned to `gitleaks/gitleaks-action@e0c47f4f8be36e29cdc102c57e68cb5cbf0e8d1e` (`v3.0.0`) with `fetch-depth: 0` and `permissions: contents: read`.
   - Update `check-gate` loop to skip `changes/*/` directories declaring `status: draft` in `delta-spec.md` or `spec.md`.
9. **Tests & Docs:**
   - `tests/integration/v070.test.ts` covering all `v0.7.0` requirements and the `v0.6.2` edge probes.
   - Update `tests/integration/v061.test.ts` version assertion to `/^\d+\.\d+\.\d+$/` so historical tests remain valid across releases.
   - Bump `package.json` (`0.7.0`), update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.

## Trade-offs
| Option | Pros | Cons | Decision |
| :--- | :--- | :--- | :--- |
| Dedicated `gitleaks` CI job on `ubuntu-latest` | Runs once (faster), least privilege, clean badge | Separate job status check | **Selected** |
| Run `gitleaks` inside 4-cell OS×Node matrix | Single job | 4× redundant git history scans | Rejected |
| Transactional preflight inside `applyPlannedFiles` | Protects `init`, `sync`, and `new-change` uniformly | One extra read pass (sub-millisecond) | **Selected** |
| Opt-in `transactional` flag only in `init.ts` | Narrower change | Leaves `sync`/`new-change` with partial writes | Rejected |
