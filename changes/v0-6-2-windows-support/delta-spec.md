# Delta Spec: v0.6.2 Full Cross-Platform Support (Windows + Linux + macOS)

**Change ID**: `v0-6-2-windows-support`
**Mode**: `brownfield`
**Status**: `Ready for QA`
**Owner**: `spec-architect`

## Summary
Make `spec-factory` fully reliable on Windows, Linux, and macOS by safely executing `.cmd` shims and `npm` without `shell: true`, normalizing CRLF line endings in integrity hashes so `validate` and `sync` work under `core.autocrlf=true`, providing OS-aware scanner install hints, cleaning up `MCP_TOOLS` metadata, and adding `windows-latest` to CI.

## ADDED Requirements
- **FR-001 (Cross-platform process helper):** Add `src/core/platform.ts` providing `resolveExecutableOnPath`, `resolveNpmCliPath`, `resolveNodeShimScript`, `containsUnsafeCmdChars`, and `spawnCrossPlatform` with `shell: false`.
  - When running `npm` on Windows, resolve `npm-cli.js` and invoke via `process.execPath` with `shell: false`.
  - When running `.cmd`/`.bat` shims on Windows, parse standard npm JS shims and invoke via `process.execPath` with `shell: false`. If a shim is not a Node wrapper, reject unsafe `cmd.exe` metacharacters (`&`, `|`, `<`, `>`, `^`, `%`, `!`, `"`, `\r`, `\n`) before invoking `ComSpec` with `/d /s /c`.
- **FR-002 (CRLF-tolerant integrity hashing):** Normalize `\r\n` to `\n` in `sha256()` (`src/fs/fingerprint.ts`) and when comparing `managed-block` content in `src/fs/writer.ts` so Windows checkouts with `core.autocrlf=true` produce identical hashes and report no false drift.
- **FR-003 (OS-aware install hints):** Add `installHints` and `getInstallHintForPlatform(spec, platform)` in `src/core/engines.ts` with `macos`, `windows`, and `linux` hints for `SECURITY_SCANNERS`.
- **FR-004 (Windows CI matrix):** Expand `.github/workflows/ci.yml` to run on both `ubuntu-latest` and `windows-latest` across Node `20` and `22` (using `shell: bash` for the `changes/*/` gate loop).

## MODIFIED Requirements
- **FR-005 (CLI subprocess callers):** Route `spawnSync` calls for `npm`, upstream SDD engines, harnesses, MCP tools, and scanners through `spawnCrossPlatform` in `check-gate.ts`, `bootstrap.ts`, `delegate.ts`, and `doctor.ts`.
- **FR-006 (Doctor hints):** `doctor.ts` uses `getInstallHintForPlatform` to show OS-appropriate install commands.
- **FR-007 (MCP tool metadata):** Remove misleading/unused `installArgs` from `codebase-memory-mcp` (`npm install -g codebase-memory-mcp` does not apply) and fix `semgrep-mcp` `installArgs` (no `--version` flag); make `ExternalToolSpec.installArgs` optional.
- **FR-008 (Release alignment):** Bump `package.json` to `0.6.2` and update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.

## REMOVED Requirements
- None.

## Non-Goals
- Publishing `spec-factory` to npm (`v1.0.0`).
- Transactional preflight in `init.ts`, `new-change.ts` hints, pre-commit rev bumps, or CI `gitleaks` step (`v0.7.0`).
- Silently installing global tools (`bootstrap --apply` remains strictly opt-in per OWASP `LLM06`).
- Modifying `.gitattributes` to force repo-wide line-ending rewrites in this patch.

## Trust Boundaries & Risks
- **OWASP A05:2025 (Command Injection):** Executing `.cmd` shims via `shell: true` on Windows allows argument injection (`&`, `|`, `%VAR%`). Mitigated by invoking `process.execPath` directly for `npm` and npm-generated JS shims, and failing closed on metacharacters for any non-Node `.cmd`/`.bat` fallback.
- **OWASP A08:2025 (Integrity Verification):** Hash normalization converts only CRLF (`\r\n`) to LF (`\n`), preserving full SHA-256 content verification against edits.
