# Tasks: v0.8.0 Concrete UX Workflow, Real Engine Bridges & Honest Capabilities

**Change ID**: `v0-8-0-engine-bridges-and-ux`

## Slice 1 — On-Demand UX Workflow
- [x] Create `core/templates/ux-spec.md`.
- [x] Add `--with-ux` support to `src/cli/commands/new-change.ts` and `src/cli/index.ts`.
- [x] Add conditional `ux-states`, `ux-a11y`, and placeholder scanning in `src/cli/commands/check-gate.ts`.

## Slice 2 — Real Engine Bridges
- [x] Create `src/engines/bridges.ts` (`ENGINE_ACTION_ALLOWLIST`, `detectWorkspaceEngines`, `resolveSafeWorkspaceFile`).
- [x] Create `src/cli/commands/ux.ts` (`spec-factory ux <slug>`, markdown-only `--import` guard, JSON-escaped YAML `source:`).
- [x] Create `src/cli/commands/archive.ts` (`spec-factory archive <slug>`, gate-enforced, `YYYY-MM-DD` guard, atomic `--force` backup/rollback).
- [x] Create `src/cli/commands/engine.ts` (`spec-factory engine run <engine> <action> [args...]`).
- [x] Register `ux`, `archive`, and `engine run` commands in `src/cli/index.ts`.

## Slice 3 — Honest Capabilities in `doctor`
- [x] Add `integrationMode` and `capabilities` to `src/core/engines.ts` (aligned with `ENGINE_ACTION_ALLOWLIST`).
- [x] Update `src/cli/commands/doctor.ts` with integration modes and workspace artifact detection.

## Verification & Release
- [x] Add `tests/integration/v080.test.ts` (11 AAA tests covering all 3 slices and security regressions).
- [x] Sync `.spec-factory/` templates, bump `package.json` to `0.8.0`, update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.
- [x] Pass `typecheck`, `build`, `npm test` (13/13, 81/81), `validate`, `doctor`, `npm audit --omit=dev`, `gitleaks`, fresh `sf-verifier-qa` `PASS` (after 3 adversarial fixes), and `check-gate` `12/12`.
