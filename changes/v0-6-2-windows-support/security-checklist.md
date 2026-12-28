# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `v0-6-2-windows-support`
**Gatekeeper Session**: `security-release` (verified against QA session `97584800-9ac6-4156-8d9d-f445efa14f6b`)
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: No new privileged surfaces added; `resolveNodeShimScript` confines parsed JS shims to the shim directory (or parent `node_modules` for `.bin`).
- [x] **A02 Security Misconfiguration**: `.github/workflows/ci.yml` keeps `permissions: contents: read` and SHA-pinned actions across `ubuntu-latest` and `windows-latest`.
- [x] **A03 Supply Chain Failures**: Zero new dependencies added; `npm audit --omit=dev` reports `found 0 vulnerabilities`. Note: `osv-scanner` is not installed locally on this Windows host (skipped cleanly by `check-gate`; install via `winget install Google.OSVScanner` to run locally).
- [x] **A04 Cryptographic Failures**: SHA-256 continues to be used for drift detection only; CRLF-to-LF normalization leaves all content edits detectable.
- [x] **A05 Injection**: Eliminated `shell: true` and raw batch spawning; `npm` and standard npm `.cmd` JS shims execute via `process.execPath` (`shell: false`), and non-Node `.cmd`/`.bat` fallbacks fail closed (`EINVAL`) on `cmd.exe` metacharacters (`\r`, `\n`, `&`, `|`, `<`, `>`, `^`, `%`, `!`, `"`). Confirmed zero leftover `spawnSync`/`execSync`/`shell: true` outside `src/core/platform.ts`.
- [x] **A06 Insecure Design**: `resolveExecutableOnPath` skips `.ps1` shims; `MCP_TOOLS` removes inaccurate `npm install -g codebase-memory-mcp` `installArgs` and `--version` from `semgrep-mcp`.
- [x] **A07 Authentication Failures**: N/A — local CLI tool.
- [x] **A08 Software/Data Integrity**: CRLF-to-LF normalization in `sha256()` preserves edit detection (verified by independent QA: bare `\r` and real edits still trigger drift/conflict).
- [x] **A09 Security Logging & Alerting**: No secrets, tokens, emails, or Drive IDs committed to tracked files.
- [x] **A10 Exceptional Conditions**: Unsafe `cmd.exe` characters and missing binaries fail closed with descriptive `EINVAL`/`ENOENT` errors.

## 2. OWASP LLM Top 10 v2.0
- [x] **LLM01 Prompt Injection**: No prompt/template changes.
- [x] **LLM02 Sensitive Info Disclosure**: Zero secrets or PII added (`gitleaks` clean).
- [x] **LLM03 Supply Chain**: Zero new packages or unpinned CI actions introduced.
- [x] **LLM05 Improper Output Handling**: CLI arguments forwarded without shell interpretation (`shell: false`).
- [x] **LLM06 Excessive Agency**: `bootstrap --apply` remains strictly opt-in; no silent global installs.
- [x] **LLM07 System Prompt Leakage**: N/A — no prompt files modified.
- [x] **LLM10 Unbounded Consumption**: Subprocess calls keep explicit timeouts (`5s`/`30s`/`180s`).

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [x] **Secrets (`gitleaks`)**: Clean (`no leaks found` across changed files). Note: run `gitleaks git --staged --no-banner` again right before commit.
- [x] **Dependency Audit (`npm audit --omit=dev` + `osv-scanner`)**: `npm audit --omit=dev` reports `0` vulnerabilities. `osv-scanner` is NOT installed on this Windows host (install with `winget install Google.OSVScanner` for local multi-ecosystem scan).
- [x] **SAST (`semgrep`)**: `semgrep` is NOT installed on this Windows host; manual review verified zero `shell: true` / `execSync` / unsafe `cmd.exe` paths.
- [x] **ASVS v5.0**: Verified input validation (`containsUnsafeCmdChars`), path confinement (`resolveNodeShimScript`), and integrity hashing (`sha256`).
- [x] **API Security / AISVS**: N/A — CLI release.
- [x] **Independent QA**: `qa-report.md` verdict is **`PASS`** (session `97584800-9ac6-4156-8d9d-f445efa14f6b`, distinct from Builder Session `e268314a-221a-4396-bd7d-13856a481e0b`). Non-blocking follow-ups recorded in `qa-report.md` (`npm_execpath` basename check, trailing backslash quoting, `realpathSync`).
- [x] **Web Hygiene**: N/A — CLI/framework repository.

## Blocking Findings (if `BLOCKED`)
- None.
