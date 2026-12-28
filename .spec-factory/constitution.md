# Project Constitution — spec-factory

## Core Principles
1. **Single Source of Truth**: Keep specs, decisions, roles, workflows, and templates in `core/` and versioned in git.
2. **Author != Reviewer**: The agent session that writes code may not approve its own QA or security gate.
3. **Security-First (OWASP)**: Embed Top 10:2025, LLM Top 10 v2.0, ASVS v5.0, `npm audit --omit=dev`, and `gitleaks` from spec to release.
4. **Evidence Over Claims**: Every gate verifies real artifacts, zero placeholders, and reproducible checks.
5. **Simplicity & Zero Lock-In**: Plain Markdown/YAML, minimal Node.js runtime dependencies (`>=20`).

## Technical Constraints
- **Language / Runtime**: TypeScript 5.8 (ESM, strict) on Node.js `>=20`
- **Test Runner**: `vitest` (`npm test`)
- **Security Scans**: `npm audit --omit=dev` + `gitleaks` (secrets) + SHA-pinned GitHub Actions CI
- **Performance Baseline**: `spec-factory init --tools all --mode hybrid` completes in `<1s`

**Version**: 1.0.0 | **Ratified**: 2026-12-27
