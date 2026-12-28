# Independent QA Report

**Change / Feature**: `v0-8-0-engine-bridges-and-ux`
**Reviewer Session**: `d4be6693-db48-4c1a-87e7-98f30eacbbfa`
**Builder Session Checked**: `e268314a-221a-4396-bd7d-13856a481e0b`
**Verdict**: `PASS`

## Verification Evidence (Re-Verification Pass After Remediation)
| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| Typecheck | `npm run typecheck` | 0 | Pass |
| Build | `npm run build` | 0 | Pass |
| Unit / Integration Tests | `npm test` | 0 | Pass (13/13 files, 81/81 tests) |
| Repo Validate | `node dist/cli/index.js validate` | 0 | Pass (`5 roles, 2 workflows, 12 templates`) |
| Version | `node dist/cli/index.js --version` | 0 | Pass (`0.8.0`) |
| Runtime Audit | `npm audit --omit=dev` | 0 | Pass (`found 0 vulnerabilities`) |
| Secrets Scan | `gitleaks dir src tests core .spec-factory changes/v0-8-0-engine-bridges-and-ux README.md CHANGELOG.md docs/es/README.md package.json --no-banner` | 0 | Pass (`no leaks found`, ~976.53 KB scanned) |
| Engine Bridge (`openspec` / `specify` / `bmad-method`) | Pass 1 CLI checks (`schemas`, `list --help`, `version`, `bmad-method ux`, `"invalid;whoami"`) | 0 / 1 | Pass (allowlists verified vs `openspec 1.11.0` & `specify 0.16.5.dev0`) |
| No `--skip-gate` Bypass | Pass 1 CLI check (`archive --skip-gate foo`) | 1 | Pass (`unknown option '--skip-gate'`) |
| Doctor (Text & JSON) | Pass 1 CLI checks (`doctor` / `doctor --json`) | 0 | Pass (`[bridged]`/`[passthrough]` + `Workspace Engine Artifacts`) |
| Metadata Parity (`engines.ts` vs `bridges.ts`) | `probe2.mjs` (`RECHECK 1`) | 0 | Pass (zero drift on `specify`, `openspec`, `bmad-method`) |
| `archive --force` Atomic Replace | `probe2.mjs` (`RECHECK 2`) | 0 | Pass (`changeDir` removed, old archive replaced, `specs/dup.md` updated, no leftover `.bak-`) |
| `archive --force` Rollback on Write Failure | `probe2.mjs` (`RECHECK 3`, `EISDIR` on `specs/rb.md`) | 1 | Pass (`changeDir` and original archive both restored cleanly) |
| `archive` Date Traversal Guard | `probe2.mjs` (`RECHECK 4`: `../escape`, `../../out`, `2026-12-28;x`, `2026/12/28`) | 1 | Pass (all rejected, `changeDir` untouched) |
| `ux --import` Extension Guard & Escaping | `probe2.mjs` (`RECHECK 5`: `.env`, `package.json`, `good.md`) | 1 / 0 | Pass (non-markdown rejected; `.md` imported with JSON-escaped `source: "good.md"`) |
| `detectWorkspaceEngines` `isDirectory()` | `probe2.mjs` (`RECHECK 6`: files named `openspec/changes`, `openspec/specs`) | 0 | Pass (`hasChangesDir=false`, `hasSpecsDir=false`) |
| Windows Junction / Prefix / Null-Byte Escape | `probe2.mjs` (`RECHECK 7`) + Pass 1 probes | 0 | Pass (blocked: `[]` / `null`) |
| Template Sync & `AGENTS.md` / `CLAUDE.md` | Pass 1 checks (`core/` vs `.spec-factory/` vs `manifest.json`) | 0 | Pass (`ca6c4d69...`, `toolVersion: "0.8.0"`, 12 lines each) |
| `README.md` Badge Parity | `Select-String -Path README.md -Pattern "tests-\d+"` | 0 | Pass (`tests-81%20passing`) |

## Prior Blocking Defects — Remediation Confirmed
1. **[HIGH -> FIXED] `src/cli/commands/archive.ts:153-185` (`archive --force` atomic replacement):** Verified both happy-path replacement (no stale `.bak-*` dir) and failure rollback (`EISDIR` on `specs/rb.md` restored both `changes/rb/` and original `changes/archive/2026-12-28-rb/`).
2. **[MEDIUM -> FIXED] `src/cli/commands/archive.ts:10, 34-43, 120-131` (`options.date` traversal guard):** `ISO_DATE_REGEX` + `archiveRoot` confinement block all tested traversal and malformed inputs.
3. **[MEDIUM -> FIXED] `src/cli/commands/ux.ts:73-81, 90` (`ux --import` markdown restriction & frontmatter escaping):** Enforces `.md`/`.markdown` on the `realpathSync`-resolved target file and escapes `source:` via `JSON.stringify(relSource)`.

## Non-Blocking Notes
- **Cleanup `rmSync(backupAbs)` placement (`src/cli/commands/archive.ts:167-169`):** Wrapping `rmSync(backupAbs, ...)` in a best-effort `try/catch` (instead of the rollback `catch`) ensures a rare backup-deletion error after `writeFileSync` cannot roll back `changeDir`/`archiveAbs` after `specs/<slug>.md` was already written.
- **`skip_specs: true` regex scope (`src/cli/commands/archive.ts:9, 117`):** Scans the full file rather than YAML frontmatter only (matches pre-existing `check-gate.ts:49`).
- **Conditional UX gate heuristics (`src/cli/commands/check-gate.ts:337-354`):** `ux-states` matches state words anywhere; `ux-a11y` passes when no checklist items exist (consistent with `FR-003`).
- **Dual-tree `openspec archive` (`src/cli/commands/archive.ts:74-112`):** Delegating to `openspec archive <slug> --yes` archives only `openspec/changes/<slug>/`, leaving `changes/<slug>/` intact.

## Test Quality Audit (`javascript-testing-best-practices`)
- [x] Tests are flat, independent, and follow **AAA** (*Arrange-Act-Assert*).
- [x] Negative / boundary / error-handling paths (`A10:2025`) are tested (non-markdown `.env` refusal, invalid/traversal `date` refusal, `archive` conflict exit `2` without `--force`, `archive --force` atomic replace, out-of-workspace import refusal, allowlist & `bmad-method` refusal).
- [x] No flaky timing or hidden global state dependencies.
