# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `check-gate-command`
**Gatekeeper Session**: `security-release`
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: Only reads fixed known filenames inside the resolved target directory; no arbitrary writes or traversal.
- [x] **A02 Security Misconfiguration**: GitHub Actions workflow uses `permissions: contents: read` and `concurrency` cancel-in-progress.
- [x] **A03 Supply Chain Failures**: Zero new npm dependencies; CI actions pinned by immutable commit SHA (`checkout@11bd7190...`, `setup-node@39370e39...`).
- [N/A] **A04 Cryptographic Failures**: No crypto operations added.
- [x] **A05 Injection**: Zero shell execution, zero `eval`, pure deterministic regex checks on local Markdown.
- [x] **A06 Insecure Design**: Mechanical enforcement replaces advisory Markdown-only trust.
- [N/A] **A07 Authentication Failures**: Local/CI CLI, no auth layer.
- [x] **A08 Software/Data Integrity**: Verifies presence of every required artifact and independent QA/security verdicts before CI passes.
- [N/A] **A09 Security Logging & Alerting**: Emits clear stdout/stderr check verdicts with zero secrets.
- [x] **A10 Exceptional Conditions**: Fails closed (`exit 1`) on missing directories, missing files, ambiguous verdicts, or `[!]` blockers.

## 2. OWASP LLM Top 10 v2.0
- [N/A] No LLM/API/MCP runtime calls added.

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [x] **Secrets (`gitleaks`)**: Verified on staged diff (`no leaks found`).
- [x] **Independent QA**: `changes/check-gate-command/qa-report.md` verdict is **`PASS`** (`f7334aca-6389-4f4a-8dcc-3ed720afab9d`).
- [x] **ASVS v5.0**: Input validation (`V2`) and fail-closed error handling (`V16`) verified.

## Blocking Findings
- None.
