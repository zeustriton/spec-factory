# Independent QA Report

**Change / Feature**: `v0-7-0-polish-and-hardening`
**Reviewer Session**: `d1816df1-f2ce-45cb-afd8-9eeddf294e4f`
**Builder Session Checked**: `e268314a-221a-4396-bd7d-13856a481e0b`
**Verdict**: `PASS`

## Verification Evidence
| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| Typecheck | `npm run typecheck` | 0 | Passed (no errors) |
| Build | `npm run build` | 0 | Passed (`dist/` rebuilt) |
| Unit / Integration Tests | `npm test` | 0 | 12/12 test files, 70/70 tests passed (3.22s) |
| Schema & Drift Validation | `node dist/cli/index.js validate` | 0 | `Validation passed: 5 roles, 2 workflows, 11 templates.` |
| Version | `node dist/cli/index.js --version` | 0 | `0.7.0` |
| Runtime Dependency Audit | `npm audit --omit=dev` | 0 | `found 0 vulnerabilities` |
| Secret Scan | `gitleaks dir src tests .github changes/v0-7-0-polish-and-hardening README.md CHANGELOG.md docs/es/README.md package.json --no-banner` | 0 | `scanned ~852900 bytes (852.90 KB) in 151ms — no leaks found` |
| Upstream Pin Verification | `git ls-remote --tags` (`gitleaks v8.30.1`, `semgrep/pre-commit v1.190.0`, `gitleaks-action v3.0.0`) | 0 | All 3 tags/SHA verified real upstream |
| CI Draft-Skip Script (Extracted) | Exact `node -e` script + Git Bash loop from `.github/workflows/ci.yml` | 0 | 14/14 edge cases matched expected; all 10 `changes/*/` dirs output `CHECK:` |
| Adversarial `platform.ts` Probes | Node ESM script against `dist/core/platform.js` | 0 | All probes passed (junction escape, traversal, `npm-cli.js` basename, `quoteCmdArg`, dotted `PATHEXT`) |
| Transactional CLI & Hardening Probes | Node ESM script against `init`, `sync`, `new-change`, `check-gate` | 0 | Zero partial writes; `init` conflict header accurate; `new-change` hint suppressed on `--dry-run`/`--json`/conflict; C1 controls stripped & pre-sliced |

## Audit Summary by File
1. **`src/fs/writer.ts` & `src/cli/commands/init.ts`** — Pass. Two-pass preflight checks all planned entries before any write when `!force`. `init.ts` defers `specs/`, `changes/`, and `manifest.json` until `!dryRun && !summary.hasConflicts` and now prints `Conflicts detected — no files were written` when `!dryRun && summary.hasConflicts` (exit code 2).
2. **`src/cli/commands/new-change.ts`** — Pass. 1-line template hint printed only when `!asJson && !dryRun && !summary.hasConflicts`. Confirmed empirically.
3. **`src/adapters/render.ts`** — Pass. `gitleaks v8.30.1` (`83d9cd684c87d95d656c1458ef04895a7f1cbd8e`) and `semgrep/pre-commit v1.190.0` (`1e97a62fff340ff14be12be6322297723a4662f0`) confirmed upstream via `git ls-remote`.
4. **`src/cli/commands/check-gate.ts`** — Pass. `sanitizeStderrExcerpt` slices `raw.slice(0, maxLen * 4)` before regex replacement, strips ASCII + C1 control chars (`\u0000-\u001f`, `\u007f-\u009f`), collapses whitespace, trims, and truncates to 200 chars + `...`; `formatOsvParseFailureDetail` omits `(stderr: ...)` when empty.
5. **`src/core/platform.ts`** — Pass.
   - `resolveNpmCliPath`: accepts `npm-cli.js` / `NPM-CLI.JS`, rejects `pnpm.cjs` and `my-npm-cli.js`.
   - `quoteCmdArg`: `""` -> `""`, `"a b\\"` -> `"\"a b\\\\\""`, `"a b\\\\"` -> `"\"a b\\\\\\\\\""`, `"C:\\dir\\"` (unquoted) unchanged.
   - `resolveNodeShimScript`: NTFS junction pointing outside `node_modules` returned `null`; `..\..\outside\evil.js` traversal returned `null`; valid shim inside `node_modules` resolved; drive-root safe `endsWith(path.sep)` prefix check confirmed.
   - `resolveExecutableOnPath`: skips `.ps1`, resolves `my.tool` -> `my.tool.CMD` and exact `exact.tool` -> `exact.tool`, returns `null` when missing.
6. **`src/cli/commands/bootstrap.ts`** — Pass. Line 51 logs `getInstallHintForPlatform(spec)` during `--apply` (consistent with line 29 in `evaluateBootstrap`).
7. **`.github/workflows/ci.yml`** — Pass.
   - `gitleaks/gitleaks-action@e0c47f4f8be36e29cdc102c57e68cb5cbf0e8d1e` matches `refs/tags/v3.0.0`, `fetch-depth: 0` is set, and top-level `permissions: contents: read` is inherited.
   - Draft-skipping inline `node -e` script (lines 53–64) verified empirically (14/14 edge cases):
     - Matches `status: draft` (LF & CRLF) only inside opening YAML frontmatter (`/^---\n([\s\S]*?)\n---(?:\n|$)/`).
     - Matches `**Status**: \`draft\`` / `**Status**: draft` (LF & CRLF) only within the first 15 lines.
     - Rejects `status: draft-review`, `status: drafting`, `status: approved`, body `status: draft` (with or without frontmatter), `**Status**: \`Ready for QA\``, line-16 `**Status**: \`draft\``, trailing text `**Status**: \`draft\` (WIP)`, and missing files.
     - Actual bash loop executed in Git Bash across all 10 `changes/*/` directories: all 10 output `CHECK:`.
8. **`tests/integration/v070.test.ts` & `tests/integration/v061.test.ts`** — Pass. Updated test asserts anchored frontmatter & header matching and absence of `grep -Eqi '^(status:`. `v061.test.ts` semver regex `/^\d+\.\d+\.\d+$/` is clean.

## Test Quality Audit (`javascript-testing-best-practices`)
- [x] Tests are flat, independent, and follow **AAA** (*Arrange-Act-Assert*).
- [x] Negative / boundary / error-handling paths (`A10:2025`) are tested for `writer.ts`, `check-gate.ts`, `platform.ts`, and `ci.yml` draft-skipping logic.
- [x] No flaky timing or hidden global state dependencies (`afterEach` restores mocks and deletes temp dirs).

## Resolved Blocking Defect (Round 1 -> Round 2)
- **Resolved** `.github/workflows/ci.yml:53` — Unanchored full-file `grep -Eqi` replaced with inline `node -e` anchored frontmatter + 15-line header check; verified empirically with 14/14 cases and exact Git Bash loop execution.

## Non-Blocking Follow-Up Notes
- `src/fs/writer.ts:158-168`: When a conflict halts Pass 2 writes, non-conflicting sibling entries are still labeled `[create]` / `[update]` in stdout alongside `[conflict]`, even though nothing was written.
- `.github/workflows/ci.yml:72-82`: On private repositories or fine-grained tokens, `gitleaks/gitleaks-action` on `pull_request` events may require `pull-requests: read` in addition to `contents: read` to fetch PR commits.
- `tests/integration/v070.test.ts`: Consider adding direct unit/integration tests for: (a) executing the extracted CI `node -e` draft-skipping script on edge inputs, (b) `resolveNodeShimScript` rejecting symlink/junction escapes outside `node_modules`, (c) `new-change` suppressing the hint on `--json`, `--dry-run`, and conflict, and (d) `bootstrap --apply` logging `getInstallHintForPlatform(spec)`.
