# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `new-change-command`
**Gatekeeper Session**: `security-release`
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: Path containment enforced by both allowlist slug regex and `applyPlannedFiles`.
- [x] **A02 Security Misconfiguration**: Safe defaults (`skip_specs: false`, `force: false`, `dryRun: false`).
- [x] **A03 Supply Chain Failures**: Zero new dependencies added (`package.json` unchanged).
- [N/A] **A04 Cryptographic Failures**: No crypto operations in this change.
- [x] **A05 Injection**: Strict slug allowlist `/^[a-z0-9][a-z0-9-]{0,63}$/`; no shell execution or `eval`.
- [x] **A06 Insecure Design**: Trust boundary (`<slug>`) documented in `delta-spec.md` before implementation.
- [N/A] **A07 Authentication Failures**: Local CLI, no auth layer.
- [x] **A08 Software/Data Integrity**: Reuses existing bundled template loader and manifest-safe writer.
- [N/A] **A09 Security Logging & Alerting**: Local CLI; emits clear stderr error messages with no secrets.
- [x] **A10 Exceptional Conditions**: Fails closed with exit code `1` and zero partial directory creation on invalid slugs or missing templates.

## 2. OWASP LLM Top 10 v2.0
- [N/A] No LLM/API/MCP runtime calls added in `new-change`.

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [x] **Secrets (`gitleaks`)**: Verified below (`no leaks found`).
- [x] **Independent QA**: `changes/new-change-command/qa-report.md` verdict is **`PASS`** (from fresh subagent session `acc96ab5-7a29-4276-9d45-1cb2e9788fc9`).
- [x] **ASVS v5.0**: Input validation (`V2`) and file handling (`V5`) verified.

## Blocking Findings
- None.
