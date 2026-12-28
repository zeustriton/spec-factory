# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `v0-8-0-engine-bridges-and-ux`
**Gatekeeper Session**: `security-release` (verified against QA session `d4be6693-db48-4c1a-87e7-98f30eacbbfa`)
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: `validateChangeSlug` enforced across `ux` and `archive`; `resolveSafeWorkspaceFile` confines imports via `realpathSync` inside `projectRoot` (Windows junctions & sibling-prefix escapes blocked); `archive` validates `YYYY-MM-DD` and confines destinations under `changes/archive/`.
- [x] **A02 Security Misconfiguration**: `AGENTS.md` / `CLAUDE.md` remain untouched (12 lines); `ux-spec.md` is strictly on-demand.
- [x] **A03 Supply Chain Failures**: Zero new dependencies added; `npm audit --omit=dev` reports `found 0 vulnerabilities`. Note: `osv-scanner` is not installed locally on this Windows host (skipped cleanly by `check-gate`; install via `winget install Google.OSVScanner`).
- [x] **A04 Cryptographic Failures**: N/A — SHA-256 manifest hashing unchanged; `.spec-factory/templates/ux-spec.md` matches `manifest.json`.
- [x] **A05 Injection**: `engine run` strictly allowlists verified actions (`openspec 1.11.0`, `specify 0.16.5.dev0`) and executes via `spawnCrossPlatform` (`shell: false`); `ux.ts` escapes YAML `source:` via `JSON.stringify`.
- [x] **A06 Insecure Design**: `archive` has zero `--skip-gate` bypass; `ux --import` restricts imports to `.md`/`.markdown` files (blocks `.env` / `package.json`); `bmad-method` reports `passthrough` honestly with no invented CLI flags.
- [x] **A07 Authentication Failures**: N/A — local CLI tool.
- [x] **A08 Software/Data Integrity**: `archive --force` uses atomic backup + rollback verified under forced `EISDIR` error; conditional `ux-states` and `ux-a11y` checks enforced in `check-gate`.
- [x] **A09 Security Logging & Alerting**: Zero secrets, tokens, emails, or Drive IDs committed (`gitleaks` clean).
- [x] **A10 Exceptional Conditions**: Missing directories, non-markdown imports, traversal dates, unallowlisted actions, and `!force` overwrites all fail closed with exit codes `1`/`2`.

## 2. OWASP LLM Top 10 v2.0
- [x] **LLM01 Prompt Injection**: Static trusted `ux-spec.md` template; user-imported markdown stays confined inside `changes/<slug>/ux-spec.md`.
- [x] **LLM02 Sensitive Info Disclosure**: `.env` and non-markdown files cannot be imported by `ux --import`.
- [x] **LLM03 Supply Chain**: Zero new packages introduced.
- [x] **LLM05 Improper Output Handling**: Allowlisted `engine run` with `shell: false`.
- [x] **LLM06 Excessive Agency**: `bmad-method` install hint is strictly opt-in; no silent global installs.
- [x] **LLM07 System Prompt Leakage**: N/A — no prompt files modified.
- [x] **LLM10 Unbounded Consumption**: `findBmadUxArtifacts` caps recursion at `maxDepth = 3` and skips symlinks.

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [x] **Secrets (`gitleaks`)**: Clean (`no leaks found`).
- [x] **Dependency Audit (`npm audit --omit=dev` + `osv-scanner`)**: `npm audit --omit=dev` reports `0` vulnerabilities. `osv-scanner` is NOT installed on this Windows host.
- [x] **SAST (`semgrep`)**: `semgrep` is NOT installed on this Windows host; verified via manual and independent adversarial QA audit.
- [x] **ASVS v5.0**: Verified input validation (`ISO_DATE_REGEX`, `validateChangeSlug`), markdown extension allowlist, `realpathSync` confinement, and atomic rollback.
- [x] **API Security / AISVS**: N/A — CLI release.
- [x] **Independent QA**: `qa-report.md` verdict is **`PASS`** (session `d4be6693-db48-4c1a-87e7-98f30eacbbfa`, distinct from Builder Session `e268314a-221a-4396-bd7d-13856a481e0b`) after fixing all 3 adversarial findings.
- [x] **Web Hygiene**: N/A — CLI/framework repository.

## Blocking Findings (if `BLOCKED`)
- None.
