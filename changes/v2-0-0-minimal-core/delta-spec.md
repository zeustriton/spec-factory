---
id: v2-0-0-minimal-core
tier: standard
status: draft
---

# Delta Spec: v2.0.0 Minimal Core & Deletion Plan

**Change ID**: `v2-0-0-minimal-core`
**Mode**: `brownfield`
**Status**: `draft`

## Summary
Tracks the approved `v2.0.0` simplification (see `docs/v2-0-0-deletion-spec.md`). This PR delivers:
1. Authoritative deletion/migration spec (`docs/v2-0-0-deletion-spec.md`).
2. **Baseline-aware audit support** (`--audit-baseline <file>`) in `v2 verify` so pre-existing CVEs produce actionable reports while new vulnerabilities fail closed (Decision #6).
3. **Informational optional scanners** in `bootstrap` (`semgrep`, `pre-commit`, `trivy`, `k6` no longer force exit `2` when absent — Decision #7).
4. Full removal of legacy `v1.2.0` files (Decisions #1–#5) queued as the next execution PR while `backup-v1.2.0` stays intact on GitHub.

## ADDED Requirements
- **FR-001 (Deletion spec):** Document all 7 approved removals and the lean `v2.0.0` architecture in `docs/v2-0-0-deletion-spec.md`.
- **FR-002 (Audit baseline):** Add optional `--audit-baseline <path>` JSON support in `v2 verify` filtering known CVE/GHSA/package entries while failing closed on any new High/Critical vulnerability.
- **FR-003 (Informational optional scanners):** In `bootstrap --all`, missing optional security scanners report as `optional/missing` without triggering exit code `2` (only missing core/engine targets when requested affect exit code).

## MODIFIED Requirements
- **FR-004 (Roadmap & docs):** Link `docs/v2-0-0-deletion-spec.md` from `README.md` and `docs/es/README.md`.

## REMOVED Requirements
- Legacy unbaselined-only reporting in `v2 verify` and noisy exit `2` for absent optional scanners in `bootstrap --all`.
