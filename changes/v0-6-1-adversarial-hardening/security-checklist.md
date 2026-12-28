# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `v0-6-1-adversarial-hardening`
**Gatekeeper Session**: `security-release` (verified against QA session `b39ebb2c-fbdf-47d0-b458-b69b3964bed3`)
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: No new privileged surfaces added.
- [x] **A02 Security Misconfiguration**: `.semgrepignore` ignores `.NET`/Python build artifacts without ignoring source code; `sync` preserves customized `constitution.md` and `withHooks`.
- [x] **A03 Supply Chain Failures**: Removed premature `npx spec-factory` install instructions; `npm audit --omit=dev`: `found 0 vulnerabilities`; `osv-scanner`: `No issues found`.
- [x] **A04 Cryptographic Failures**: N/A — no cryptographic code touched.
- [x] **A05 Injection**: `managed-block.ts` uses `() => block` callback; `delegate` passes args safely via `shell: false`.
- [x] **A06 Insecure Design**: Closed template-bypass and self-approval loopholes in `check-gate.ts` (`PASS | FAIL`, `APPROVED | BLOCKED`, unchecked `[ ]`, `Builder Session == Reviewer Session`).
- [x] **A07 Authentication Failures**: N/A — local CLI tool.
- [x] **A08 Software/Data Integrity**: `.spec-factory/templates/handoff.md` and synced adapters tracked in git; `manifest.json` hashes managed blocks cleanly.
- [x] **A09 Security Logging & Alerting**: No secrets or personal paths committed.
- [x] **A10 Exceptional Conditions**: `validate` and `sync` handle user edits outside managed blocks and customized `constitution.md` without destructive overwrites.

## 2. OWASP LLM Top 10 v2.0
- [x] **LLM01 Prompt Injection**: Static trusted templates and roles only.
- [x] **LLM02 Sensitive Info Disclosure**: Zero secrets or PII present.
- [x] **LLM03 Supply Chain**: No new packages or unpinned CI actions introduced.
- [x] **LLM05 Improper Output Handling**: N/A — CLI and Markdown docs.
- [x] **LLM06 Excessive Agency**: `sync` does not overwrite customized `constitution.md` without explicit intent.
- [x] **LLM07 System Prompt Leakage**: No credentials inside managed guides or templates.
- [x] **LLM10 Unbounded Consumption**: Non-.NET managed guide remains 10 lines.

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [x] **Secrets (`gitleaks`)**: Verified on staged diff before commit (`gitleaks git --staged --no-banner`).
- [x] **Dependency Audit (`npm audit --omit=dev` + `osv-scanner`)**: `found 0 vulnerabilities` and `No issues found`.
- [x] **SAST (`semgrep`)**: No unsafe execution patterns added.
- [x] **ASVS v5.0**: Verified gate integrity and safe file-hashing logic.
- [x] **API Security / AISVS**: N/A — CLI release.
- [x] **Independent QA**: `qa-report.md` verdict is **`PASS`** (session `b39ebb2c-fbdf-47d0-b458-b69b3964bed3`).
- [x] **Web Hygiene**: N/A — CLI/framework repository.

## Blocking Findings (if `BLOCKED`)
- None.
