# Delta Spec: v0.8.0 Concrete UX Workflow, Real Engine Bridges & Honest Capabilities

**Change ID**: `v0-8-0-engine-bridges-and-ux`
**Mode**: `brownfield`
**Status**: `Ready for QA`
**Owner**: `spec-architect`

## Summary
Replace declarative-only upstream engine references with concrete, verified integrations across 3 cohesive slices without inflating `AGENTS.md` / `CLAUDE.md`:
1. **On-demand UX workflow:** `core/templates/ux-spec.md`, `new-change --with-ux`, and mechanical `check-gate` checks (`ux-states`, `ux-a11y`, placeholders) triggered only when `ux-spec.md` is present.
2. **Real engine bridges:** `src/engines/bridges.ts`, `spec-factory ux <slug>`, `spec-factory archive <slug>` (gate-enforced standalone merge/archive or real `openspec archive` delegation), and `spec-factory engine run <engine> <action> [args...]` with verified allowlists.
3. **Honest capability reporting:** `doctor` reports `integrationMode` (`bridged` vs `passthrough`), verified actions, and detected workspace artifacts (`.specify/`, `speckit-*`, `openspec/`, `_bmad/` / `_bmad-output/`).

## ADDED Requirements
- **FR-001 (On-demand UX template):** Add `core/templates/ux-spec.md` covering user journeys, information architecture, UI states matrix (`loading`, `empty`, `error`, `success`), WCAG 2.2 AA accessibility checklist, responsive breakpoints, and QA verification criteria. Do not add a 6th always-on role to `AGENTS.md`.
- **FR-002 (`new-change --with-ux`):** Add `--with-ux` option to `new-change` to scaffold `changes/<slug>/ux-spec.md` with `change_id` substituted.
- **FR-003 (Conditional UX gates in `check-gate`):** When `ux-spec.md` exists in the gated directory, enforce:
  - `ux-states`: contains `loading`, `empty`, `error`, and `success` (case-insensitive).
  - `ux-a11y`: contains zero unchecked `- [ ]` checklist items.
  - Scan `ux-spec.md` in `no-placeholders`.
  When `ux-spec.md` is absent, add zero checks and zero overhead.
- **FR-004 (Workspace engine bridge detection):** Add `src/engines/bridges.ts` with `detectWorkspaceEngines(projectRoot)` detecting `openspec/`, `.specify/` + `speckit-*` skills, and `_bmad/` / `_bmad-output/` (including candidate UX markdown files without following symlinks outside `projectRoot`).
- **FR-005 (`spec-factory ux <slug>`):** Scaffold `changes/<slug>/ux-spec.md`, optionally import a validated workspace-local markdown file via `--import <relativePath>` or `--from-bmad` (rejecting path traversal and symlinks escaping `projectRoot`), and print the opt-in BMAD install hint when `bmad-method` is missing.
- **FR-006 (`spec-factory archive <slug>`):** Enforce `evaluateGate(changeDir)` before archiving (supports `--no-audit`, `--dry-run`, `--force`). If `openspec/changes/<slug>/` exists and `openspec` is installed, delegate to `openspec archive <slug> --yes`. Otherwise, merge delta sections into `specs/<slug>.md` (unless `skip_specs: true`) and atomically move `changes/<slug>/` to `changes/archive/YYYY-MM-DD-<slug>/`.
- **FR-007 (`spec-factory engine run <engine> <action> [args...]`):** Execute verified allowlisted subcommands for `openspec` and `specify` via `spawnCrossPlatform` (`shell: false`), failing closed on unknown actions or engines. For `bmad-method`, do not invent CLI subcommands — direct users to `delegate bmad-method`.
- **FR-008 (Honest `doctor` reporting):** Add `integrationMode` and `capabilities` to `UPSTREAM_ENGINES`, and add a `Workspace Engine Artifacts` section to `doctor` (text and `--json`).

## MODIFIED Requirements
- **FR-009 (CLI registration):** Register `ux`, `archive`, `engine run`, and `new-change --with-ux` in `src/cli/index.ts`.
- **FR-010 (Release alignment):** Bump `package.json` to `0.8.0`, sync `.spec-factory/` templates in this repo so `validate` passes cleanly, and update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.

## REMOVED Requirements
- None.

## Non-Goals
- Adding an always-on 6th UX role to `AGENTS.md` / `CLAUDE.md`.
- Guessing or hardcoding unverified `bmad-method` CLI flags while `bmad-method` is not installed.
- Allowing `archive` to bypass `check-gate` (no `--skip-gate` flag).
- Silently installing global upstream engines (`LLM06`).

## Trust Boundaries & Risks
- **OWASP A01:2025 / A05:2025 (Path Traversal & Command Injection):** `ux`, `archive`, and `--import` validate slugs (`validateChangeSlug`) and confine imported paths via `realpathSync` inside `projectRoot`. `engine run` strictly allowlists verified actions and invokes `spawnCrossPlatform` (`shell: false`).
- **OWASP A08:2025 (Integrity / Gate Bypass):** `archive` refuses to merge or move any change that fails `evaluateGate`.
- **OWASP A10:2025 (Fail Closed):** Existing archive destinations and existing `ux-spec.md` files are never overwritten without `--force`.
