# Implementation Plan: `check-gate <path>` Command

**Spec**: [`delta-spec.md`](./delta-spec.md) | **Date**: 2026-12-28

## Technical Approach
Pure deterministic file inspection using `node:fs` and `node:path`. Zero new dependencies (`A03:2025`). Returns structured `{ ok, targetDir, checks[], failures[] }` for both human-readable and `--json` output.

## Architecture Trade-Offs (`system-design-primer`)

| Dimension | Choice | Trade-Off / Rejected Alternative |
| :--- | :--- | :--- |
| **Simplicity** | Deterministic Markdown regex checks | Rejected adding an AST parser dep; templates have a strict predictable contract |
| **Strictness (`A10:2025`)** | Fail closed (`exit 1`) on any missing/ambiguous verdict | Prefer false rejection over silently passing unverified code |
| **CI Portability** | GitHub Actions workflow using `node dist/cli/index.js check-gate` | Zero external marketplace actions beyond `actions/checkout` and `actions/setup-node` |

## Files to Create / Modify
- `src/cli/commands/check-gate.ts` — gate checks & CLI runner
- `src/cli/index.ts` — register `check-gate <path>` (`--json`)
- `tests/integration/check-gate.test.ts` — AAA tests covering every scenario
- `.github/workflows/ci.yml` — automated CI enforcing build, tests, `validate`, and `check-gate`
