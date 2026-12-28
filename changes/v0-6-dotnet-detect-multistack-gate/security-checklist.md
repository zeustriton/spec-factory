# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `v0-6-dotnet-detect-multistack-gate`
**Gatekeeper Session**: `security-release` (verified against QA session `8993acaa-7a5e-47bb-ad82-aa889588a6b4`)
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: No new routes or privileged actions added.
- [x] **A02 Security Misconfiguration**: Safe defaults; non-.NET repos receive 10-line guide, `.NET` repos receive explicit inline caveats.
- [x] **A03 Supply Chain Failures**: No new runtime npm dependencies added; `npm audit --omit=dev` returned `found 0 vulnerabilities`; `check-gate` now runs `osv-scanner` when available on `PATH`.
- [x] **A04 Cryptographic Failures**: N/A — no cryptographic code touched.
- [x] **A05 Injection**: `runOsvScannerCheck()` uses `spawnSync(..., { shell: false, timeout: 30_000 })` with fixed argument array — no shell interpolation.
- [x] **A06 Insecure Design**: Trust boundaries documented in `delta-spec.md`; fail-closed JSON parsing for `osv-scanner`.
- [x] **A07 Authentication Failures**: N/A — local CLI tool.
- [x] **A08 Software/Data Integrity**: `package.json` version (`0.6.0`), `CHANGELOG.md`, `README.md`, and `docs/es/README.md` aligned accurately.
- [x] **A09 Security Logging & Alerting**: No secrets or personal paths logged or committed.
- [x] **A10 Exceptional Conditions**: `detectDotnetProject()` bounds directory recursion (`maxDepth = 2`) and ignores heavy folders (`node_modules`, `.git`, `dist`, `bin`, `obj`, `.spec-factory`); `osv-scanner` handles `ENOENT` and parse errors cleanly.

## 2. OWASP LLM Top 10 v2.0
- [x] **LLM01 Prompt Injection**: Static trusted templates and fixed inline `.NET` rules only.
- [x] **LLM02 Sensitive Info Disclosure**: Zero secrets or personal paths present.
- [x] **LLM03 Supply Chain**: No new MCP servers or unpinned packages introduced.
- [x] **LLM05 Improper Output Handling**: N/A — CLI and Markdown docs.
- [x] **LLM06 Excessive Agency**: Read-only directory scan and advisory/gate checks only.
- [x] **LLM07 System Prompt Leakage**: No credentials or secrets inside generated `AGENTS.md` / `CLAUDE.md`.
- [x] **LLM10 Unbounded Consumption**: Zero extra lines in `AGENTS.md` / `CLAUDE.md` for non-.NET repos; bounded 4-line inline warning for `.NET` repos only.

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [x] **Secrets (`gitleaks`)**: Verified on staged diff before commit (`gitleaks git --staged --no-banner`).
- [x] **Dependency Audit (`npm audit --omit=dev` + `osv-scanner`)**: `found 0 vulnerabilities` and `osv-scanner` integrated into `check-gate`.
- [x] **SAST (`semgrep`)**: No unsafe execution patterns; `spawnSync` uses `shell: false`.
- [x] **ASVS v5.0**: Verified bounded filesystem scanning and safe subprocess invocation.
- [x] **API Security / AISVS**: N/A — CLI release.
- [x] **Independent QA**: `qa-report.md` verdict is **`PASS`** (session `8993acaa-7a5e-47bb-ad82-aa889588a6b4`).
- [x] **Web Hygiene**: N/A — CLI/framework repository.

## Blocking Findings (if `BLOCKED`)
- None.
