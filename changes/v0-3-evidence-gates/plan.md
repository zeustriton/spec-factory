# Implementation Plan: Evidence-Based Gates (v0.3)

**Spec**: [`delta-spec.md`](./delta-spec.md) | **Date**: 2026-12-28

## Technical Approach
Keep `check-gate` dependency-free (`node:fs`, `node:path`, `node:child_process`). Add deterministic checks:
1. `findPlaceholders()` scanning checked artifacts + root `.spec-factory/constitution.md`.
2. `checkSpecContract()` verifying `FR-\d{3}` + `## Non-Goals` (greenfield) or `ADDED/MODIFIED/REMOVED` / `skip_specs: true` (brownfield).
3. `runNpmAuditCheck()` using argument-array `spawnSync` (zero shell injection) when `package-lock.json` exists and `--no-audit` is not set.
4. Fix `reviewerSession.startsWith("<")` and `new-change` whitespace/conflict-header issues.

## Architecture Trade-Offs
- **Auto-audit vs opt-in flag**: Auto-enabled when `package-lock.json` exists (safe by default); `--no-audit` available for offline unit tests/air-gapped fixtures.
- **Zero new dependencies (`A03:2025`)**: Pure Node built-ins.
