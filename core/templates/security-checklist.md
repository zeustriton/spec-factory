# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `<id>`
**Gatekeeper Session**: `security-release`
**Verdict**: `APPROVED` | `BLOCKED`

> Mark each item `[x]` (verified), `[N/A]` (justified), or `[!]` (blocking finding).

## 1. OWASP Top 10:2025
- [ ] **A01 Broken Access Control**: Least privilege enforced; authz verified server-side.
- [ ] **A02 Security Misconfiguration**: Safe defaults; no debug flags or exposed stack traces.
- [ ] **A03 Supply Chain Failures**: Dependencies minimized, pinned, audited; CI actions pinned by SHA.
- [ ] **A04 Cryptographic Failures**: No weak hashes/ciphers; TLS & secret storage enforced.
- [ ] **A05 Injection**: Strict input validation & parameterized APIs; no unsafe `eval` / shell concat.
- [ ] **A06 Insecure Design**: Trust boundaries documented in spec and threat-checked.
- [ ] **A07 Authentication Failures**: Proper session/token handling; brute-force controls if applicable.
- [ ] **A08 Software/Data Integrity**: Manifests/hashes/signatures verified where applicable.
- [ ] **A09 Security Logging & Alerting**: Security-relevant failures logged without leaking secrets/PII.
- [ ] **A10 Exceptional Conditions**: Fail-closed error handling; no swallowed exceptions.

## 2. OWASP LLM Top 10 v2.0 *(when AI / LLM / Agents / MCP are used)*
- [ ] **LLM01 Prompt Injection**: Untrusted content isolated from system instructions.
- [ ] **LLM02 Sensitive Info Disclosure**: No secrets/PII sent to logs or unauthorized prompts.
- [ ] **LLM03 Supply Chain**: Model/plugin/MCP sources verified and pinned.
- [ ] **LLM05 Improper Output Handling**: LLM outputs validated/escaped before execution or rendering.
- [ ] **LLM06 Excessive Agency**: Destructive/external tool actions require explicit approval & minimal scopes.
- [ ] **LLM07 System Prompt Leakage**: No credentials or hidden secrets placed inside prompts.
- [ ] **LLM10 Unbounded Consumption**: Limits, timeouts, or rate caps defined where applicable.

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [ ] **Secrets (`gitleaks`)**: Zero hardcoded tokens, API keys, or credentials.
- [ ] **Dependency Audit (`npm audit --omit=dev`)**: 0 high/critical runtime vulnerabilities (attach command result).
- [ ] **SAST (`semgrep`)**: Zero unresolved critical/high findings.
- [ ] **ASVS v5.0**: Relevant `V1`–`V16` controls checked for the change's risk level.
- [ ] **API Security / AISVS *(if applicable)***: OWASP API Security Top 10 (REST/GraphQL) and OWASP AISVS checks verified.
- [ ] **Independent QA**: `qa-report.md` verdict is **`PASS`**.
- [ ] **Web Hygiene *(if public web app)***: `favicon`, `robots.txt`, `sitemap.xml`, OG tags, `README.md`, `LICENSE`, and honest initial state (no fake pre-checked scores).

## Blocking Findings (if `BLOCKED`)
- `<ID / file:line>` — severity, impact, required remediation.
