# Implementation Plan: `new-change <slug>` Command

**Spec**: [`delta-spec.md`](./delta-spec.md) | **Date**: 2026-12-28

## Technical Approach
Reuse the existing `loadCore()` template loader and `applyPlannedFiles()` safe writer (so we inherit path-traversal protection, `--dry-run`, `--force`, and conflict exit code `2` automatically — zero duplicated file-writing logic).

## Architecture Trade-Offs (`system-design-primer`)

| Dimension | Choice | Trade-Off / Rejected Alternative |
| :--- | :--- | :--- |
| **Simplicity / Coupling** | Reuse `loadCore()` + `applyPlannedFiles()` | Rejected manual `writeFileSync` loop to avoid duplicating conflict/dry-run/safety logic |
| **Security Blast Radius (`A01` / `A05`)** | Strict allowlist slug regex `/^[a-z0-9][a-z0-9-]{0,63}$/` | Rejects uppercase/underscores instead of silently mutating user slug |
| **Dependencies (`A03:2025`)** | Zero new dependencies | Uses existing `node:path` + `core/` |

## Files to Create / Modify
- `src/cli/commands/new-change.ts` — slug validation + template rendering + safe write
- `src/cli/index.ts` — register `new-change <slug>` command
- `tests/integration/new-change.test.ts` — AAA integration tests (happy path, `--skip-specs`, `--dry-run --json`, conflict without `--force`, invalid/traversal slugs)
