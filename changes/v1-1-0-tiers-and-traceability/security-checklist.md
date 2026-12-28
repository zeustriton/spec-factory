# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `v1-1-0-tiers-and-traceability`
**Gatekeeper Session**: `security-release` (verified against QA session `1d05592f-120a-4d64-b3a6-0617b77d7718`)
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: `tier: trivial` blocks governance/agent-rule `.md` files (`AGENTS.md`, `CLAUDE.md`, `.spec-factory/`, `.claude/`, `.opencode/`, `.agents/`, `.cursor/`, `.orca/`), CI, deps, and code paths.
- [x] **A02 Security Misconfiguration**: Default tier remains `standard` (100% backwards-compatible across all 12 historical `changes/*/`).
- [x] **A03 Supply Chain Failures**: Zero new dependencies added; `npm audit --omit=dev` reports `found 0 vulnerabilities`. Note: `osv-scanner` is not installed locally on this Windows host (skipped cleanly by `check-gate`).
- [x] **A04 Cryptographic Failures**: N/A — no cryptographic code touched.
- [x] **A05 Injection**: `--verify-cmd` strictly tokenizes on whitespace, rejects `& | ; > < $ \` % ! ^ \0 \r \n ( ) " '`, and executes via `spawnCrossPlatform` (`shell: false`). Commands are never read from untrusted markdown files.
- [x] **A06 Insecure Design**: Closed all 5 adversarial bypasses caught across 3 QA rounds (`-uall` untracked dirs, governance `.md` paths, committed diff via `origin/main...HEAD` / `HEAD~1 HEAD`, `--no-renames` against `git mv src/app.ts docs/moved.md`, frontmatter-only `skip_specs: true`, word-boundary `FR-xxx` traceability).
- [x] **A07 Authentication Failures**: N/A — local CLI tool.
- [x] **A08 Software/Data Integrity**: Honest `GATE_DISCLAIMER` clarifies mechanical checks do not replace domain/human acceptance; `critical` tier requires `FR-xxx` traceability and `qa-evidence`.
- [x] **A09 Security Logging & Alerting**: Zero secrets, personal paths, emails, or Drive IDs committed (`gitleaks` clean).
- [x] **A10 Exceptional Conditions**: Invalid `--tier` and unsafe `--verify-cmd` fail closed with exit `1`.

## 2. OWASP LLM Top 10 v2.0
- [x] **LLM01 Prompt Injection**: Commands are never parsed from markdown artifacts.
- [x] **LLM02 Sensitive Info Disclosure**: Zero secrets or PII added.
- [x] **LLM03 Supply Chain**: Zero new packages introduced.
- [x] **LLM05 Improper Output Handling**: Strict command tokenization with `shell: false`.
- [x] **LLM06 Excessive Agency**: `--verify-cmd` executes only when explicitly passed by caller/CI.
- [x] **LLM07 System Prompt Leakage**: N/A.
- [x] **LLM10 Unbounded Consumption**: `verify-cmd` timeout capped at `120s`; git checks capped at `5s`/`10s`.

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [x] **Secrets (`gitleaks`)**: Clean (`no leaks found`).
- [x] **Dependency Audit (`npm audit --omit=dev` + `osv-scanner`)**: `npm audit --omit=dev` reports `0` vulnerabilities. `osv-scanner` is NOT installed locally on this Windows host.
- [x] **SAST (`semgrep`)**: `semgrep` is NOT installed locally on this Windows host; verified via manual and 3-round adversarial QA audit.
- [x] **ASVS v5.0**: Verified allowlist-based anti-downgrade, `--no-renames` git diff check, and strict command tokenization.
- [x] **API Security / AISVS**: N/A — CLI release.
- [x] **Independent QA**: `qa-report.md` verdict is **`PASS`** (session `1d05592f-120a-4d64-b3a6-0617b77d7718`, distinct from Builder Session `e268314a-221a-4396-bd7d-13856a481e0b`).
- [x] **Web Hygiene**: N/A — CLI/framework repository.

## Blocking Findings (if `BLOCKED`)
- None.
