# Session Handoff

**Change / Feature**: `v0-6-2-windows-support`
**From Role**: `builder`
**Builder Session**: `e268314a-221a-4396-bd7d-13856a481e0b`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `https/github.com/zeustriton/spec-factory`
**Status**: `Ready for QA`

## Summary of Changes
- `src/core/platform.ts` — new cross-platform helper with `resolveExecutableOnPath`, `resolveNpmCliPath`, `resolveNodeShimScript`, `containsUnsafeCmdChars`, and `spawnCrossPlatform` (`shell: false`). Handles `npm` on Windows via `npm-cli.js` + `process.execPath`, parses standard npm `.cmd`/`.bat` JS shims (blocking path traversal outside the shim root / `node_modules`), and rejects unsafe `cmd.exe` metacharacters (`\r`, `\n`, `&`, `|`, `<`, `>`, `^`, `%`, `!`, `"`) before any `ComSpec` fallback.
- `src/core/engines.ts` — added `PlatformInstallHints`, `installHints` (`macos`, `linux`, `windows`), and `getInstallHintForPlatform()`; made `installArgs` optional; cleaned `MCP_TOOLS` metadata (`codebase-memory-mcp` has no bogus `npm install -g`, `semgrep-mcp` drops `--version`).
- `src/cli/commands/check-gate.ts`, `src/cli/commands/bootstrap.ts`, `src/cli/commands/delegate.ts`, `src/cli/commands/doctor.ts` — routed subprocess calls through `spawnCrossPlatform` and used `getInstallHintForPlatform` for install hints.
- `src/fs/fingerprint.ts` — normalized `\r\n` to `\n` in `sha256()` so Windows `core.autocrlf=true` checkouts no longer trigger false drift in `validate` or `sync`.
- `src/fs/writer.ts` — normalized `\r\n` to `\n` when checking `managed-block` equality.
- `.github/workflows/ci.yml` — expanded CI matrix to `os: ["ubuntu-latest", "windows-latest"]` × `node-version: ["20", "22"]`, with `shell: bash` for the `changes/*/` gate loop.
- `tests/integration/v062.test.ts` — 7 AAA regression tests covering CRLF hashing/validate/sync, `npm-cli.js` execution, `.cmd` shim parsing & traversal block, metacharacter guard, OS-aware hints & `MCP_TOOLS` hygiene, and live Windows `check-gate` `npm-audit`.
- `tests/integration/v061.test.ts` — updated version check to match `^0\.6\.\d+$`.
- `package.json` (`0.6.2`), `CHANGELOG.md`, `README.md` (`tests-60%20passing`, `version-0.6.2`, `v0.6.2` roadmap), `docs/es/README.md` (`v0.6.2`).

## Exact Next Step
In a fresh `sf-verifier-qa` session, independently review the git diff (focusing on `src/core/platform.ts` command-injection and path-traversal safety, CRLF normalization scope, and `.github/workflows/ci.yml`), run `npm run typecheck && npm run build && npm test && node dist/cli/index.js validate && node dist/cli/index.js --version && node dist/cli/index.js delegate openspec --version && npm audit --omit=dev`, verify **11/11 test files, 60/60 tests passing**, `validate` passing, and write `changes/v0-6-2-windows-support/qa-report.md` with your distinct `**Reviewer Session**:` UUID and explicit verdict `**Verdict**: \`PASS\`` or `**Verdict**: \`FAIL\``.
