# Project Constitution

## Core Principles
1. **Single Source of Truth**: Keep specs, decisions, and agent instructions versioned in git.
2. **Author != Reviewer**: The agent session that writes code may not approve its own QA or security gate.
3. **Security-First (OWASP)**: Embed Top 10:2025, LLM Top 10 v2.0 (when AI/LLM/MCP is used), and ASVS v5.0 from spec to release.
4. **Simplicity & YAGNI**: Prefer minimal diffs, small single-responsibility functions, and justified dependencies.
5. **Evidence Over Claims**: Every change ships with automated AAA tests and reproducible verification output.

## Technical Constraints
- **Language / Runtime**: `<fill in>`
- **Test Runner**: `<fill in>`
- **Security Scans**: `gitleaks` (secrets) + `semgrep` (SAST)
- **Performance Baseline** *(optional)*: `k6` thresholds (`perf-thresholds.md`)

**Version**: 1.0.0 | **Ratified**: `<YYYY-MM-DD>`
