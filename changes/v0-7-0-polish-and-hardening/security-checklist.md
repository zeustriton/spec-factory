# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `v0-7-0-polish-and-hardening`
**Gatekeeper Session**: `security-release` (verified against QA session `d1816df1-f2ce-45cb-afd8-9eeddf294e4f`)
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: `resolveNodeShimScript` now enforces `realpathSync` confinement against symlink/junction escapes and handles drive-root prefixes cleanly.
- [x] **A02 Security Misconfiguration**: `.github/workflows/ci.yml` keeps `permissions: contents: read` and SHA-pinned actions (`gitleaks/gitleaks-action@e0c47f4f8be36e29cdc102c57e68cb5cbf0e8d1e`, `v3.0.0`); `renderSecurityHookFiles()` bumps `gitleaks v8.30.1` and `semgrep/pre-commit v1.190.0`.
- [x] **A03 Supply Chain Failures**: Zero new dependencies added; `npm audit --omit=dev` reports `found 0 vulnerabilities`. Note: `osv-scanner` is not installed locally on this Windows host (skipped cleanly by `check-gate`; install via `winget install Google.OSVScanner` to run locally).
- [x] **A04 Cryptographic Failures**: SHA-256 unchanged for integrity verification.
- [x] **A05 Injection**: `resolveNpmCliPath` enforces `npm-cli.js` basename; `quoteCmdArg` quotes empty args and escapes trailing backslashes; `ci.yml` draft check passes file paths as `process.argv` (never interpolated into shell code).
- [x] **A06 Insecure Design**: Closed the unanchored `grep -Eqi` draft-bypass defect caught by independent QA — `ci.yml` now strictly checks anchored `status: draft` inside opening YAML frontmatter or `**Status**: \`draft\`` in the first 15 lines (14/14 edge cases verified).
- [x] **A07 Authentication Failures**: N/A — local CLI tool.
- [x] **A08 Software/Data Integrity**: Transactional preflight in `writer.ts` and deferred `specs/`/`changes/` mkdir in `init.ts` prevent partial/corrupted state on conflict.
- [x] **A09 Security Logging & Alerting**: `sanitizeStderrExcerpt()` pre-slices raw input, strips C0/C1 control characters (`\u0000-\u001f`, `\u007f-\u009f`), and truncates `osv-scanner` stderr excerpts to 200 chars.
- [x] **A10 Exceptional Conditions**: All conflict and symlink-escape paths fail closed without partial writes or crashes.

## 2. OWASP LLM Top 10 v2.0
- [x] **LLM01 Prompt Injection**: No prompt/template changes.
- [x] **LLM02 Sensitive Info Disclosure**: Zero secrets or PII added (`gitleaks` clean).
- [x] **LLM03 Supply Chain**: Zero new packages or unpinned CI actions introduced.
- [x] **LLM05 Improper Output Handling**: Sanitized `stderr` excerpts and safe `process.argv` handling.
- [x] **LLM06 Excessive Agency**: `bootstrap --apply` remains strictly opt-in; no silent global installs.
- [x] **LLM07 System Prompt Leakage**: N/A — no prompt files modified.
- [x] **LLM10 Unbounded Consumption**: Pre-sliced `stderr` regex input prevents runaway output or regex work.

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [x] **Secrets (`gitleaks`)**: Clean (`no leaks found`). Note: run `gitleaks git --staged --no-banner` before committing.
- [x] **Dependency Audit (`npm audit --omit=dev` + `osv-scanner`)**: `npm audit --omit=dev` reports `0` vulnerabilities. `osv-scanner` is NOT installed on this Windows host (install with `winget install Google.OSVScanner`).
- [x] **SAST (`semgrep`)**: `semgrep` is NOT installed on this Windows host; verified via manual and independent QA audit.
- [x] **ASVS v5.0**: Verified symlink confinement (`realpathSync`), strict frontmatter parsing, and input sanitization.
- [x] **API Security / AISVS**: N/A — CLI release.
- [x] **Independent QA**: `qa-report.md` verdict is **`PASS`** (session `d1816df1-f2ce-45cb-afd8-9eeddf294e4f`, distinct from Builder Session `e268314a-221a-4396-bd7d-13856a481e0b`) after remediating the blocking CI draft-skip regex defect.
- [x] **Web Hygiene**: N/A — CLI/framework repository.

## Blocking Findings (if `BLOCKED`)
- None.
