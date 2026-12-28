# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `v0-5-1-cbm-dotnet-guidance`
**Gatekeeper Session**: `security-release` (verified against QA session `a05b11c2-eaa5-4291-b9e5-1ebdebe2cc02`)
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: N/A — documentation/guidance template and compact prompt pointer only.
- [x] **A02 Security Misconfiguration**: Safe defaults; guide is loaded on demand and does not alter security hook defaults.
- [x] **A03 Supply Chain Failures**: No new dependencies added; `npm audit --omit=dev` returned `found 0 vulnerabilities`.
- [x] **A04 Cryptographic Failures**: N/A — no cryptographic code touched.
- [x] **A05 Injection**: N/A — static Markdown guidance only.
- [x] **A06 Insecure Design**: Explicitly warns `.NET / C#` teams not to rely blindly on `codebase-memory-mcp` where Roslyn semantics are required.
- [x] **A07 Authentication Failures**: N/A — no auth surface.
- [x] **A08 Software/Data Integrity**: Verified clean diff scoped to template, role lines, managed guide, and tests.
- [x] **A09 Security Logging & Alerting**: No secrets or personal paths included.
- [x] **A10 Exceptional Conditions**: Recommends bounded searches instead of hanging on `search_code` timeouts on large C# files.

## 2. OWASP LLM Top 10 v2.0
- [x] **LLM01 Prompt Injection**: Static trusted template with no external untrusted inputs.
- [x] **LLM02 Sensitive Info Disclosure**: Zero secrets or PII present.
- [x] **LLM03 Supply Chain**: No new MCP servers or packages installed.
- [x] **LLM05 Improper Output Handling**: N/A — Markdown documentation only.
- [x] **LLM06 Excessive Agency**: Advisory guidance only; no automatic installs or destructive commands.
- [x] **LLM07 System Prompt Leakage**: No credentials or hidden tokens in prompts/guides.
- [x] **LLM10 Unbounded Consumption**: Managed guide stays 10 lines (`<= 20`) and directs agents to use `codebase-memory-mcp` + on-demand docs to minimize token waste.

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [x] **Secrets (`gitleaks`)**: Verified on staged diff before commit (`gitleaks git --staged --no-banner`).
- [x] **Dependency Audit (`npm audit --omit=dev`)**: `found 0 vulnerabilities` (exit 0).
- [x] **SAST (`semgrep`)**: No executable code logic added beyond one string literal in `renderManagedGuide()`.
- [x] **ASVS v5.0**: N/A — no runtime security control changes.
- [x] **API Security / AISVS**: N/A — no API or LLM runtime changes.
- [x] **Independent QA**: `qa-report.md` verdict is **`PASS`** (session `a05b11c2-eaa5-4291-b9e5-1ebdebe2cc02`).
- [x] **Web Hygiene**: N/A — CLI/framework repository.

## Blocking Findings (if `BLOCKED`)
- None.
