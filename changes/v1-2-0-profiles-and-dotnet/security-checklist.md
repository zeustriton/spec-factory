# Security Release Checklist

**Change / Release**: `v1-2-0-profiles-and-dotnet`
**Role**: `security-release`
**Verdict**: `APPROVED`

## OWASP Top 10:2025 & ASVS v5.0 Verification
- [x] **A01 Broken Access Control:** N/A for CLI-only change; `doctor` and `check-gate` operate strictly within the target workspace directory.
- [x] **A02 Cryptographic Failures:** No new secrets, tokens, or cryptographic primitives introduced.
- [x] **A03 Supply Chain Security:** Zero new runtime npm dependencies; `npm audit --omit=dev` reports `0 vulnerabilities`; native `dotnet-vuln` scans transitive NuGet packages directly via the official `.NET` SDK when a `.NET` project is detected.
- [x] **A04 Injection / A05 Command Injection:** All `dotnet` and `tasklist` invocations use `spawnCrossPlatform` with `shell: false`, hardcoded argument arrays, explicit timeouts, and `maxBuffer: 10 * 1024 * 1024`.
- [x] **A06 Insecure Design / A10 Fail Closed:** Invalid `--profile` exits `1`; `parseDotnetVulnerabilitiesJson` strictly validates object/array shapes across all nested fields, rejects NuGet schema v1 `problems[]` errors, and flags unknown/missing severities; `runDotnetVulnCheck` fails closed on non-zero exit codes, empty stdout, and invalid JSON.
- [x] **A09 Security Logging & Sanitization:** `sanitizeStderrExcerpt` strips ANSI CSI escape sequences and C0/C1 control characters and truncates excerpts to 200 chars before display.
- [x] **ASVS v5.0 / Public Repo Hygiene:** Zero local paths, emails, credentials, or private tokens in changed files.

## OWASP LLM Top 10 v2.0
- [x] **LLM06 Excessive Agency:** Windows `codebase-memory-mcp.exe` orphan check (`tasklist`) is strictly read-only and prints a manual cleanup hint (`Stop-Process -Name codebase-memory-mcp`); zero auto-kill or auto-install code paths exist.
- [x] **LLM02 Sensitive Information Disclosure:** Only sanitized truncated diagnostic excerpts are printed.

## Scanners & Gate Evidence
- [x] `npm audit --omit=dev` → `found 0 vulnerabilities` (exit `0`).
- [x] `gitleaks dir --no-banner .` → `no leaks found` (exit `0`; `gitleaks git --staged --no-banner` also executed before commit).
- [x] `osv-scanner` / `semgrep`: not installed in this local Windows environment (left uninstalled per user policy); multi-OS GitHub Actions CI covers `ubuntu-latest` + `windows-latest` across Node `20` & `22` plus SHA-pinned `gitleaks/gitleaks-action@v3.0.0`.
- [x] Independent QA (`sf-verifier-qa`, Reviewer Session `a3273004-2860-4875-86cf-a28becb4d60e` != Builder Session `e268314a-221a-4396-bd7d-13856a481e0b`) → `PASS`.
