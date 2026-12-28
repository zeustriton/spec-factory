# Technical Plan: v0.8.0 Concrete UX Workflow, Real Engine Bridges & Honest Capabilities

**Change ID**: `v0-8-0-engine-bridges-and-ux`
**Author Role**: `system-architect`

## Architecture & Slices
### Slice 1 — On-Demand UX Workflow
- `core/templates/ux-spec.md`: concise UX contract template (journeys, IA, states matrix, WCAG 2.2 AA checklist, responsive breakpoints, QA criteria).
- `src/cli/commands/new-change.ts`: optional `withUx?: boolean` adds `ux-spec.md` to `planned`.
- `src/cli/commands/check-gate.ts`: conditional `ux-states`, `ux-a11y`, and placeholder scan when `ux-spec.md` exists.

### Slice 2 — Real Engine Bridges
- `src/engines/bridges.ts`:
  - `ENGINE_ACTION_ALLOWLIST` for `openspec` (verified against `1.11.0 --help`) and `specify` (verified against `0.16.5.dev0 --help`).
  - `detectWorkspaceEngines(projectRoot)`: inspects `openspec/`, `.specify/`, `speckit-*` skill dirs, `_bmad/`, `_bmad-output/` (and lists UX markdown files with `realpathSync` confinement).
  - `resolveSafeWorkspaceFile(projectRoot, rawPath)`: blocks absolute paths outside `projectRoot`, `..` escapes, and symlink escapes.
- `src/cli/commands/ux.ts`: scaffolds or imports `changes/<slug>/ux-spec.md` via transactional `applyPlannedFiles`; supports `--import <path>`, `--from-bmad`, `--dry-run`, `--force`, `--json`.
- `src/cli/commands/archive.ts`: runs `evaluateGate` first (supports `--no-audit`); delegates to `openspec archive <slug> --yes` when OpenSpec change exists & binary is available; otherwise merges delta into `specs/<slug>.md` (unless `skip_specs: true`) and moves `changes/<slug>/` to `changes/archive/YYYY-MM-DD-<slug>/`.
- `src/cli/commands/engine.ts`: `runEngineAction({ engine, action, args })` enforces `ENGINE_ACTION_ALLOWLIST` and executes via `spawnCrossPlatform` (`shell: false`).

### Slice 3 — Honest Capability Visibility in `doctor`
- `src/core/engines.ts`: add `integrationMode?: "bridged" | "passthrough"` and `capabilities?: readonly string[]` to `ExternalToolSpec`, populated for all 3 `UPSTREAM_ENGINES`.
- `src/cli/commands/doctor.ts`: include `integrationMode`, `capabilities`, and `workspaceArtifacts` (new `"workspace"` group + JSON field) in `doctor`.

## Trade-offs
| Option | Pros | Cons | Decision |
| :--- | :--- | :--- | :--- |
| On-demand `ux-spec.md` + conditional gate | 0 extra tokens on CLI/backend repos; real mechanical gate on UI changes | Opt-in via `--with-ux` or `ux` command | **Selected** |
| Always-on 6th UX role in `AGENTS.md` | Always visible | Token tax on every turn even for non-UI repos | Rejected |
| Real `openspec` / `specify` allowlist + `_bmad-output/` file bridge | Uses real installed capabilities without guessing `bmad-method` flags | `bmad-method` CLI execution waits until installed | **Selected** |
| Invent `bmad-method` subcommands | Looks symmetrical | Dishonest / broken against real CLI | Rejected |
| Enforce `evaluateGate` inside `archive` (no `--skip-gate`) | Prevents unverified merges into `specs/` | Requires passing QA/security before archiving | **Selected** |
