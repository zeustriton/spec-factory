# Independent QA Report

**Change / Feature**: `v0-6-2-windows-support`
**Reviewer Session**: `97584800-9ac6-4156-8d9d-f445efa14f6b`
**Builder Session Checked**: `e268314a-221a-4396-bd7d-13856a481e0b`
**Verdict**: `PASS`

## Verification Evidence
| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| Typecheck | `npm run typecheck` | 0 | Clean (`tsc -p tsconfig.json --noEmit`) |
| Build | `npm run build` | 0 | Clean (`tsc -p tsconfig.json`) |
| Unit / Integration Tests | `npm test` | 0 | **11/11 test files, 60/60 tests passed** (4.25s) |
| CLI Validate | `node dist/cli/index.js validate` | 0 | `Validation passed: 5 roles, 2 workflows, 11 templates.` |
| CLI Version | `node dist/cli/index.js --version` | 0 | `0.6.2` |
| Delegate OpenSpec | `node dist/cli/index.js delegate openspec --version` | 0 | `1.11.0` |
| Delegate Spec Kit | `node dist/cli/index.js delegate specify --version` | 0 | `specify 0.16.5.dev0` |
| Runtime Dep Audit | `npm audit --omit=dev` | 0 | `found 0 vulnerabilities` |
| Secret Scan | `gitleaks dir src tests .github changes/v0-6-2-windows-support --no-banner` | 0 | `no leaks found` (~808 KB scanned) |
| OSV-Scanner | `Get-Command osv-scanner` | N/A | **Not installed on PATH** (skipped cleanly by `check-gate.ts`) |
| Semgrep | `Get-Command semgrep` | N/A | **Not installed on PATH** |
| Adversarial Edge Probes | Inline ESM probe against `dist/core/platform.js`, `dist/fs/fingerprint.js`, `dist/fs/writer.js`, `dist/core/engines.js` | 0 | Injection guards, traversal blocks, real shim execution, and CRLF tamper detection all verified |

## Independent Code & Security Audit
1. **`src/core/platform.ts`**
   - Verified zero leftover `spawnSync` / `shell: true` / `execSync` calls elsewhere in `src/`.
   - `shell: false` is enforced on every `spawnSync` call.
   - `resolveNodeShimScript` resolves the real installed `openspec.cmd` directly to `node_modules\@fission-ai\openspec\bin\openspec.js` and invokes it via `process.execPath`.
   - Path-traversal probes (`..\escape.js` from global shim root and `..\..\node_modules2\evil\x.js` sibling-prefix confusion from `.bin`) both returned `null`.
   - `ComSpec` fallback probes for a non-Node `.cmd` shim in a path containing spaces and parentheses (`Program Files (x86)\My Tool\echo-args.cmd`) passed with argument `world (1)`.
   - Metacharacter injection probes (`&`, `%USERNAME%`, `|`, `"`, `\n`, `!PATH!`, and unsafe shim path `a&b`) were all rejected fail-closed with `EINVAL` and empty stdout.
   - `resolveExecutableOnPath` ignores `.ps1` entries in `PATHEXT`.
2. **`src/core/engines.ts`**
   - All 6 `SECURITY_SCANNERS` include `macos`, `linux`, and `windows` entries in `installHints`.
   - `MCP_TOOLS`: `codebase-memory-mcp` has `installArgs: undefined` and Windows release link; `semgrep-mcp` has `["uv", "tool", "install", "semgrep-mcp"]` without `--version`.
   - `UPSTREAM_ENGINES` retain `installArgs` for `bootstrap --apply`.
3. **CLI callers (`check-gate.ts`, `bootstrap.ts`, `delegate.ts`, `doctor.ts`)**
   - All subprocess execution routes through `spawnCrossPlatform`.
   - `doctor.ts`, `delegate.ts`, and `bootstrap.ts` (`evaluateBootstrap`) use `getInstallHintForPlatform`.
4. **`src/fs/fingerprint.ts` & `src/fs/writer.ts`**
   - `sha256()` normalizes only `\r\n` to `\n`. Verified bare `\r` and single-character edits produce distinct hashes.
   - Verified CRLF-only edits pass `validate` and report `unchanged` for managed blocks, while real edits + CRLF still fail `validate` (exit 1) and report `conflict` in `applyPlannedFiles`.
5. **`.github/workflows/ci.yml`**
   - Matrix covers `["ubuntu-latest", "windows-latest"]` × `["20", "22"]` with `fail-fast: false`.
   - `permissions: contents: read` and SHA-pinned actions (`actions/checkout@11bd7190...`, `actions/setup-node@39370e39...`) are preserved.
   - `changes/*/` gate loop explicitly uses `shell: bash`.
   - `npm run typecheck && npm run build` runs safely on `windows-latest` default shell (`pwsh`).
6. **`tests/integration/v062.test.ts` & `tests/integration/v061.test.ts`**
   - `v062.test.ts` uses 7 flat, independent AAA tests with temp-dir cleanup in `afterEach`.
   - `v061.test.ts` version assertion updated to `/^0\.6\.\d+$/`.

## Test Quality Audit (`javascript-testing-best-practices`)
- [x] Tests are flat, independent, and follow **AAA** (*Arrange-Act-Assert*).
- [x] Negative / boundary / error-handling paths (`A10:2025`) are tested (traversal escape, metacharacter rejection, CRLF drift avoidance).
- [x] No flaky timing or hidden global state dependencies.

## Non-Blocking Hardening Notes (for Follow-Up)
- **`src/core/platform.ts:76-79` (`resolveNpmCliPath`)**: Accepts any existing `.js`/`.cjs`/`.mjs` file in `env.npm_execpath`. Verified empirically that setting `npm_execpath` to `pnpm.cjs` causes `resolveNpmCliPath` to return `pnpm.cjs` instead of `npm-cli.js`. Consider requiring `path.basename(npmExecPath).toLowerCase() === "npm-cli.js"`.
- **`src/core/platform.ts:125-127` (`quoteCmdArg`)**: Arguments containing spaces and ending in a trailing backslash (e.g., `"C:\\some dir\\"`) are wrapped without escaping the trailing backslash, which can affect `CommandLineToArgvW` consumers; empty string arguments (`""`) are not quoted and are dropped during space-joining.
- **`src/core/platform.ts:112-120` (`resolveNodeShimScript`)**: Uses lexical `path.resolve` rather than `realpathSync` (defense-in-depth note against symlinks/junctions inside `node_modules`). Also `allowedRoot` at a drive root (`C:\`) would produce `C:\\` in the `startsWith` prefix check (unlikely in practice).
- **`src/core/platform.ts:37` (`resolveExecutableOnPath`)**: `path.extname(command) !== ""` skips `PATHEXT` lookup for extensionless names containing dots (e.g., `my.tool`).
- **`src/cli/commands/bootstrap.ts:51`**: Logs `spec.installCommand` during `--apply` instead of `getInstallHintForPlatform(spec)` (currently equivalent since `UPSTREAM_ENGINES` define no platform-specific `installHints`).
- **`tests/integration/v062.test.ts`**: Consider adding direct integration tests for `ComSpec` fallback (`EINVAL` on `&`/`%`/path-with-`&`, plus spaces+parens `.cmd` execution), `resolveExecutableOnPath` skipping `.ps1`, and tampered+CRLF files still failing `validate`.
