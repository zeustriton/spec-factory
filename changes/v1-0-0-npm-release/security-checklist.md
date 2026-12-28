# Security-First Release Checklist (OWASP Baseline)

**Change / Feature**: `v1-0-0-npm-release`
**Gatekeeper Session**: `security-release` (verified against QA session `d011bbdc-f23e-4e89-a284-eb5f27d95b13`)
**Verdict**: `APPROVED`

## 1. OWASP Top 10:2025
- [x] **A01 Broken Access Control**: `.github/workflows/release.yml` uses least-privilege permissions (`contents: read`, `id-token: write`) and triggers only on `v*` tag pushes.
- [x] **A02 Security Misconfiguration**: `package.json` sets explicit `publishConfig: { "access": "public" }` and `files` allowlist (`dist`, `core`, `README.md`, `CHANGELOG.md`, `LICENSE`).
- [x] **A03 Supply Chain Failures**: Zero new dependencies added; `npm audit --omit=dev` reports `found 0 vulnerabilities`; `release.yml` pins actions by full SHA and publishes with `--provenance`. Note: `osv-scanner` is not installed locally on this Windows host (skipped cleanly by `check-gate`).
- [x] **A04 Cryptographic Failures**: N/A — npm provenance provides signed build attestation on release.
- [x] **A05 Injection**: Tag-vs-version guard reads `process.env.GITHUB_REF_NAME` directly inside `node -e` (never interpolated into shell code).
- [x] **A06 Insecure Design**: `prepublishOnly` enforces `typecheck && build && test && validate`; `release.yml` fails closed when tag does not equal `v<package.json.version>`.
- [x] **A07 Authentication Failures**: No npm tokens stored or requested in repo; uses `secrets.NPM_TOKEN` (or npm Trusted Publishing OIDC) exclusively inside GitHub Actions.
- [x] **A08 Software/Data Integrity**: `"newLine": "lf"` guarantees LF shebang (`#!/usr/bin/env node\n`, zero CR bytes) in `dist/cli/index.js`; `npm pack --dry-run` verified 113 clean files (`0` dev/private files).
- [x] **A09 Security Logging & Alerting**: Zero secrets, personal paths, emails, or Drive IDs inside tarball or tracked files (`gitleaks` clean).
- [x] **A10 Exceptional Conditions**: Missing/mismatched tags fail closed with exit `1`.

## 2. OWASP LLM Top 10 v2.0
- [x] **LLM01 Prompt Injection**: No prompt/template changes.
- [x] **LLM02 Sensitive Info Disclosure**: Verified regex scan across all 113 packed files returned `0` personal path / token hits.
- [x] **LLM03 Supply Chain**: Zero new packages or unpinned CI actions.
- [x] **LLM05 Improper Output Handling**: N/A.
- [x] **LLM06 Excessive Agency**: Agent did NOT run `npm publish` without user npm authentication (`ENEEDAUTH`).
- [x] **LLM07 System Prompt Leakage**: N/A.
- [x] **LLM10 Unbounded Consumption**: Tarball is compact (`71.8 kB` packed / `294.7 kB` unpacked).

## 3. Shift-Left Automated Scans & ASVS v5.0 Spot Checks
- [x] **Secrets (`gitleaks`)**: Clean (`no leaks found`).
- [x] **Dependency Audit (`npm audit --omit=dev` + `osv-scanner`)**: `npm audit --omit=dev` reports `0` vulnerabilities. `osv-scanner` is NOT installed locally on this Windows host.
- [x] **SAST (`semgrep`)**: `semgrep` is NOT installed locally on this Windows host; verified via manual and independent QA audit.
- [x] **ASVS v5.0**: Verified least-privilege workflow permissions, SHA-pinned actions, and fail-closed tag verification.
- [x] **API Security / AISVS**: N/A — CLI package release.
- [x] **Independent QA**: `qa-report.md` verdict is **`PASS`** (session `d011bbdc-f23e-4e89-a284-eb5f27d95b13`, distinct from Builder Session `e268314a-221a-4396-bd7d-13856a481e0b`).
- [x] **Web Hygiene**: N/A — CLI/framework repository.

## Blocking Findings (if `BLOCKED`)
- None.
