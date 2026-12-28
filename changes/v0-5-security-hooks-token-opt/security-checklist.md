# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `v0-5-security-hooks-token-opt`
**Gatekeeper Session**: `security-release` (verified against QA session `fcb39c81-fcb1-456e-92a3-3281a81a707f`)
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: No new privileged routes or access-control bypasses; `--with-hooks` only writes repo-local dotfiles.
- [x] **A02 Security Misconfiguration**: Safe defaults; `.gitleaks.toml` uses `[extend] useDefault = true` and narrow placeholder regexes only — does NOT blindly ignore `tests/`.
- [x] **A03 Supply Chain Failures**: No new runtime npm dependencies added; `npm audit --omit=dev` returned `found 0 vulnerabilities`.
- [x] **A04 Cryptographic Failures**: N/A — CLI does not implement custom cryptography or secret storage.
- [x] **A05 Injection**: No shell concatenation or `eval` introduced; generated hook configs are static templates.
- [x] **A06 Insecure Design**: Trust boundaries documented in `delta-spec.md`; no blind ignores, no silent installs.
- [x] **A07 Authentication Failures**: N/A — local CLI tool with no user authentication surface.
- [x] **A08 Software/Data Integrity**: Pre-commit hook configs pin explicit upstream versions (`gitleaks v8.24.0`, `semgrep v1.116.0`).
- [x] **A09 Security Logging & Alerting**: CLI output does not log credentials or PII.
- [x] **A10 Exceptional Conditions**: Boundary tests verify safe `.gitleaks.toml` and compact guide line limit (`<= 20`).

## 2. OWASP LLM Top 10 v2.0
- [x] **LLM01 Prompt Injection**: Managed guide directs agents to read templates on demand without embedding untrusted inputs.
- [x] **LLM02 Sensitive Info Disclosure**: Managed guide and hook configs contain no secrets or personal paths.
- [x] **LLM03 Supply Chain**: MCP tool registry lists official upstream sources (`DeusData/codebase-memory-mcp`, `semgrep/mcp`).
- [x] **LLM05 Improper Output Handling**: N/A — static file templates only.
- [x] **LLM06 Excessive Agency**: `bootstrap --apply` remains strictly opt-in; no silent global installations.
- [x] **LLM07 System Prompt Leakage**: No credentials or hidden secrets placed inside generated agent guides.
- [x] **LLM10 Unbounded Consumption**: `renderManagedGuide()` reduced to 10 lines (`<= 20`) and points to `codebase-memory-mcp` to lower per-turn token consumption.

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [x] **Secrets (`gitleaks`)**: Verified on staged diff before commit (`gitleaks git --staged --no-banner`).
- [x] **Dependency Audit (`npm audit --omit=dev`)**: `found 0 vulnerabilities` (exit 0).
- [x] **SAST (`semgrep`)**: Pre-commit template enforces `--config=p/owasp-top-ten --error`.
- [x] **ASVS v5.0**: Verified configuration hygiene and narrow allowlist rules.
- [x] **API Security / AISVS**: Added concise checklist item referencing OWASP API Security Top 10 and OWASP AISVS.
- [x] **Independent QA**: `qa-report.md` verdict is **`PASS`** (session `fcb39c81-fcb1-456e-92a3-3281a81a707f`).
- [x] **Web Hygiene**: N/A — CLI/framework repository, not a deployed public web app.

## Blocking Findings (if `BLOCKED`)
- None.
