# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `v0-3-evidence-gates`
**Gatekeeper Session**: `security-release`
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: Only reads fixed known artifacts and project root `.spec-factory/constitution.md`.
- [x] **A02 Security Misconfiguration**: Safe-by-default live `npm audit` enabled when `package-lock.json` exists.
- [x] **A03 Supply Chain Failures**: Upgraded `zod@^4.6.7` (resolved HIGH `GHSA-mrhx-c7xc-m3w5`); **`npm audit --omit=dev` → `found 0 vulnerabilities`**.
- [N/A] **A04 Cryptographic Failures**: No crypto operations added.
- [x] **A05 Injection**: `spawnSync("npm", ["audit", "--omit=dev", "--json"])` uses argument array with zero shell interpolation and 30s timeout.
- [x] **A06 Insecure Design**: Mechanical evidence gates prevent rubber-stamped approvals.
- [N/A] **A07 Authentication Failures**: Local/CI CLI, no auth layer.
- [x] **A08 Software/Data Integrity**: Verifies placeholder absence, spec contract completeness, and independent review verdict.
- [N/A] **A09 Security Logging & Alerting**: Emits clear stdout/stderr check verdicts with zero secrets.
- [x] **A10 Exceptional Conditions**: Fails closed (`exit 1`) on placeholders, missing contracts, unparseable audit output, or high/critical vulns.

## 2. OWASP LLM Top 10 v2.0
- [N/A] No LLM/API/MCP runtime calls added.

## 3. Shift-Left Automated Scans & Evidence
- [x] **`npm audit --omit=dev`**: `found 0 vulnerabilities`.
- [x] **Secrets (`gitleaks`)**: Verified on staged diff (`no leaks found`).
- [x] **Independent QA**: `changes/v0-3-evidence-gates/qa-report.md` verdict is **`PASS`** (`45486161-ebff-4506-a76e-6a4462c99800`).

## Blocking Findings
- None.
