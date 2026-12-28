# Independent QA Report

**Change / Feature**: `new-change-command`
**Reviewer Session**: `acc96ab5-7a29-4276-9d45-1cb2e9788fc9` (independent `verifier-qa` session; Author != Reviewer)
**Verdict**: `PASS`

## Verification Evidence
| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| Build / Typecheck | `cd . && npm run typecheck && npm run build` | `0` | Clean TypeScript typecheck and build (`tsc -p tsconfig.json --noEmit` & `tsc -p tsconfig.json`). |
| Unit / Integration Tests | `npm test` (`vitest run`) | `0` | **5/5 test files, 27/27 tests passed** (1.75s). Includes `tests/integration/new-change.test.ts` (6/6 passed, 184ms). |
| Acceptance: Dry run & JSON output | `node dist/cli/index.js new-change my-feature --dry-run --json` (temp dir) | `0` | Structured JSON emitted (`command`, `slug`, `skipSpecs: false`, `dryRun: true`, `hasConflicts: false`, 4 `create` entries). `FILES_AFTER_DRY_RUN=0`. |
| Acceptance: Invalid / unsafe slug (`A05:2025`, `A10:2025`) | `node dist/cli/index.js new-change -- ../evil` (temp dir) | `1` | Rejected with `Error: Invalid change slug '../evil'. Use 1-64 lowercase letters, digits, or hyphens, starting with a letter or digit.` `FILES_AFTER_EVIL=0`. |
| Acceptance: Happy path & `--skip-specs` | `node dist/cli/index.js new-change docs-fix --skip-specs` (temp dir) | `0` | Created all 4 files (`delta-spec.md`, `handoff.md`, `plan.md`, `tasks.md`) under `changes/docs-fix/` with `change_id: "docs-fix"` and `skip_specs: true` in YAML frontmatter. |
| Acceptance: Existing change protection | Modified `changes/docs-fix/delta-spec.md` to `# custom`, re-ran `node dist/cli/index.js new-change docs-fix` | `2` | `[conflict]` reported for `delta-spec.md`, `[unchanged]` for other 3 files, `# custom` preserved. |

## OWASP & Code Review Notes
- **`src/cli/commands/new-change.ts`**:
  - Enforces strict allowlist regex `/^[a-z0-9][a-z0-9-]{0,63}$/` before invoking `loadCore()` or `applyPlannedFiles()`.
  - Reuses `applyPlannedFiles` which enforces `isSafeRelativePath` root containment (`resolvedTarget.startsWith(resolvedRoot + path.sep)`).
  - Fails closed (`throw new Error(...)` caught in `src/cli/index.ts`, writing to stderr and setting `process.exitCode = 1`) on invalid slugs or missing bundled templates (`A10:2025`), with zero partial directory creation on invalid slug.
- **Minor non-blocking observations**:
  - `validateChangeSlug` calls `slug.trim()` prior to regex validation, so leading/trailing spaces (e.g. `"  my-slug  "`) are silently normalized instead of rejected. Not a security bypass since the trimmed output still passes the allowlist regex.
  - Non-JSON stdout header prints `Created brownfield change '<slug>'` even when `summary.hasConflicts` is `true` (exit code is still properly `2`).

## Test Quality Audit (`javascript-testing-best-practices`)
- [x] Tests are flat, independent, and follow **AAA** (*Arrange-Act-Assert*). (First test uses explicit `// Arrange / // Act / // Assert` comments; remaining 5 follow the same pattern cleanly.)
- [x] Negative / boundary / error-handling paths (`A10:2025`) are tested (8 invalid slug cases including traversal, slashes, uppercase, spaces, leading hyphen, empty string, 65 chars; plus conflict exit code `2` and `--force`).
- [x] No flaky timing or hidden global state dependencies (isolated `mkdtempSync` temp dirs cleaned in `afterEach`).

*Non-blocking test note*: `tests/integration/new-change.test.ts` does not have an automated Vitest assertion for `--json` output shape or the missing-template failure branch (`--json` was verified manually via CLI above).

## Defects Found (Required if `FAIL`)
None. Ready to hand off to `security-release`.
