# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `v0-4-upstream-orchestrator`
**Gatekeeper Session**: `security-release`
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: `delegate` validates engine IDs against a strict allowlist (`specify`, `openspec`, `bmad-method`).
- [x] **A02 Security Misconfiguration**: `bootstrap` defaults to safe non-destructive reporting; requires explicit `--apply`.
- [x] **A03 Supply Chain Failures**: Zero new npm dependencies; `npm audit --omit=dev` → **`found 0 vulnerabilities`**.
- [N/A] **A04 Cryptographic Failures**: No crypto operations added.
- [x] **A05 Injection**: `spawnSync` invoked with argument arrays and `shell: false` (zero shell interpolation).
- [x] **A06 Insecure Design**: Orchestrator delegates safely while keeping `check-gate` enforcement centralized.
- [N/A] **A07 Authentication Failures**: Local CLI.
- [x] **A08 Software/Data Integrity**: Registry defines explicit official install commands.
- [N/A] **A09 Security Logging & Alerting**: Clear stdout/stderr output with zero secrets.
- [x] **A10 Exceptional Conditions**: Missing or unknown engines fail closed (`exit 1`) with clear install guidance.

## 2. OWASP LLM Top 10 v2.0
- [x] **LLM06 Excessive Agency**: `bootstrap` never installs global software silently; requires explicit `--apply`.

## 3. Shift-Left Automated Scans & Evidence
- [x] **`npm audit --omit=dev`**: `found 0 vulnerabilities`.
- [x] **Secrets (`gitleaks`)**: Verified on staged diff (`no leaks found`).
- [x] **Independent QA**: `changes/v0-4-upstream-orchestrator/qa-report.md` verdict is **`PASS`** (`b102c9af-9471-46c0-a041-029bc543b0be`).

## Blocking Findings
- None.
