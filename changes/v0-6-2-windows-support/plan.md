# Technical Plan: v0.6.2 Full Cross-Platform Support

**Change ID**: `v0-6-2-windows-support`
**Author Role**: `system-architect`

## Architecture & Minimal Changes
1. **New module:** `src/core/platform.ts`
   - Centralizes Windows executable resolution (`PATH` + `PATHEXT`), `npm-cli.js` lookup, npm `.cmd` shim JS-target extraction, metacharacter guard, and `spawnCrossPlatform`.
2. **Updated callers:**
   - `src/cli/commands/check-gate.ts`: `runNpmAuditCheck` and `runOsvScannerCheck` call `spawnCrossPlatform`.
   - `src/cli/commands/bootstrap.ts`: calls `spawnCrossPlatform` and guards optional `installArgs`.
   - `src/cli/commands/delegate.ts`: calls `spawnCrossPlatform` with `shell: false` preserved.
   - `src/cli/commands/doctor.ts`: `probeCommand` calls `spawnCrossPlatform`; `collectDoctorChecks` calls `getInstallHintForPlatform`.
3. **Updated registry:** `src/core/engines.ts`
   - `installArgs?: string[]`, `installHints?: PlatformInstallHints`, `getInstallHintForPlatform(spec, platform)`.
   - Clean `MCP_TOOLS` metadata.
4. **CRLF normalization:**
   - `src/fs/fingerprint.ts`: `sha256()` normalizes `\r\n` to `\n`.
   - `src/fs/writer.ts`: `managed-block` equality check normalizes `\r\n` to `\n`.
5. **CI matrix:** `.github/workflows/ci.yml`
   - Matrix `os: [ubuntu-latest, windows-latest]` × `node-version: ["20", "22"]`.
   - `shell: bash` on the `changes/*/` gate loop.
6. **Tests & Docs:**
   - `tests/integration/v062.test.ts` covering CRLF hashing/validate/sync, `npm-cli.js` execution, npm `.cmd` shim parsing, metacharacter rejection, multi-OS hints, `MCP_TOOLS` hygiene, and live Windows `check-gate` `npm audit`.
   - Update `tests/integration/v061.test.ts` version assertion to accept `0.6.x` patches.
   - Update `package.json`, `CHANGELOG.md`, `README.md`, `docs/es/README.md`.

## Trade-offs
| Option | Pros | Cons | Decision |
| :--- | :--- | :--- | :--- |
| `shell: true` on Windows | One-line change | Command injection risk (OWASP A05 / CVE-2024-27980) | Rejected |
| Direct `process.execPath` for `npm` & npm JS shims + strict metacharacter guard fallback | Zero shell for Node CLIs, safe fallback for binary/batch shims | Slightly more code (~120 lines in `platform.ts`) | **Selected** |
| Normalize `\r\n` → `\n` in `sha256()` | Fixes `validate`/`sync` on all Windows repos regardless of `.gitattributes` or `core.autocrlf` | Minor string replace per hash | **Selected** |
| Repo-wide `.gitattributes` renormalize | Forces LF on checkout | Doesn't help user repos without `.gitattributes`; touches unrelated files | Deferred |

## Security Boundaries
- `resolveNodeShimScript` rejects paths escaping the shim directory tree (Wait: npm global shims sit in `%APPDATA%\npm\` and reference `%APPDATA%\npm\node_modules\...`, so verify `resolvedScript.startsWith(shimDir + path.sep)` and `existsSync(resolvedScript)` and JS extension `.(js|cjs|mjs)`!).
- `spawnCrossPlatform` rejects unsafe `cmd.exe` metacharacters before any `ComSpec` fallback (`error` returned, zero process spawned).
