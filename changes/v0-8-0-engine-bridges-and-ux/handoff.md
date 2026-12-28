# Session Handoff

**Change / Feature**: `v0-8-0-engine-bridges-and-ux`
**From Role**: `builder`
**Builder Session**: `e268314a-221a-4396-bd7d-13856a481e0b`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `https/github.com/zeustriton/spec-factory`
**Status**: `Ready for QA`

## Summary of Changes
- **Slice 1 (On-demand UX workflow):**
  - `core/templates/ux-spec.md` (+ synced `.spec-factory/templates/ux-spec.md` & `.spec-factory/manifest.json`) — concise UX contract template (user journeys, IA, `loading`/`empty`/`error`/`success` states matrix, WCAG 2.2 AA checklist, responsive breakpoints, QA criteria). Zero changes to `AGENTS.md` / `CLAUDE.md`.
  - `src/cli/commands/new-change.ts` & `src/cli/index.ts` — `--with-ux` scaffolds `changes/<slug>/ux-spec.md`.
  - `src/cli/commands/check-gate.ts` — conditional `ux-states`, `ux-a11y`, and placeholder scan when `ux-spec.md` exists.
- **Slice 2 (Real engine bridges):**
  - `src/engines/bridges.ts` — `ENGINE_ACTION_ALLOWLIST` (verified against `openspec 1.11.0` & `specify 0.16.5.dev0`), `detectWorkspaceEngines`, `resolveSafeWorkspaceFile` (`realpathSync` confinement).
  - `src/cli/commands/ux.ts` — `spec-factory ux <slug>` (template or validated `--import` / `--from-bmad` from `_bmad-output/`).
  - `src/cli/commands/archive.ts` — `spec-factory archive <slug>` (gate-enforced, no `--skip-gate`; standalone merge to `specs/<slug>.md` + move to `changes/archive/YYYY-MM-DD-<slug>/`, or real `openspec archive <slug> --yes`).
  - `src/cli/commands/engine.ts` — `spec-factory engine run <engine> <action> [args...]` with strict allowlist and `spawnCrossPlatform` (`shell: false`).
- **Slice 3 (Honest capability visibility):**
  - `src/core/engines.ts` — `integrationMode` (`bridged` / `passthrough`) & `capabilities` on `UPSTREAM_ENGINES`.
  - `src/cli/commands/doctor.ts` — displays `[bridged]` / `[passthrough]` tags and adds `Workspace Engine Artifacts` section (text and `--json`).
- **Tests & Docs:** `tests/integration/v080.test.ts` (11 AAA tests), `package.json` (`0.8.0`), `CHANGELOG.md`, `README.md` (`tests-81%20passing`, `version-0.8.0`), `docs/es/README.md`.

## Exact Next Step
In a fresh `sf-verifier-qa` session, independently audit all 3 slices (especially path/symlink confinement in `src/engines/bridges.ts` & `ux.ts`, gate enforcement & overwrite protection in `archive.ts`, allowlist & `shell: false` safety in `engine.ts`, conditional UX gate in `check-gate.ts`, and honest `doctor` output), run `npm run typecheck && npm run build && npm test && node dist/cli/index.js validate && node dist/cli/index.js --version && node dist/cli/index.js engine run openspec schemas && npm audit --omit=dev`, verify **13/13 test files, 81/81 tests passing**, and write `changes/v0-8-0-engine-bridges-and-ux/qa-report.md` with your distinct `**Reviewer Session**:` UUID and explicit verdict `**Verdict**: \`PASS\`` or `**Verdict**: \`FAIL\``.
