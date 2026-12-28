# Independent QA Report

**Change / Feature**: `v1-0-0-npm-release`
**Reviewer Session**: `d011bbdc-f23e-4e89-a284-eb5f27d95b13`
**Builder Session Checked**: `e268314a-221a-4396-bd7d-13856a481e0b`
**Verdict**: `PASS`

## Verification Evidence
| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| Typecheck | `npm run typecheck` | `0` | Passed (`tsc -p tsconfig.json --noEmit`) |
| Build | `npm run build` | `0` | Passed (`tsc -p tsconfig.json`) |
| Unit / Integration Tests | `npm test` | `0` | `14 passed (14)` test files, `85 passed (85)` tests (incl. `tests/integration/v100.test.ts` `4/4`) |
| Core Schema & Drift Validate | `node dist/cli/index.js validate` | `0` | `Validation passed: 5 roles, 2 workflows, 12 templates.` |
| CLI Version | `node dist/cli/index.js --version` | `0` | `1.0.0` |
| Runtime Dependency Audit | `npm audit --omit=dev` | `0` | `found 0 vulnerabilities` |
| Tarball Dry-Run | `npm pack --dry-run` | `0` | `113` files, `71.8 kB` packed (`294.7 kB` unpacked); clean allowlist |
| Secret Scan (changed + source dirs) | `gitleaks dir src tests .github changes/v1-0-0-npm-release package.json tsconfig.json README.md CHANGELOG.md docs/es/README.md --no-banner` | `0` | `no leaks found` (~997.17 KB scanned) |
| Secret Scan (tarball source set) | `gitleaks dir dist core README.md CHANGELOG.md LICENSE package.json --no-banner` | `0` | `no leaks found` (~997.17 KB scanned) |
| Release Tag Guard Execution | Executed extracted `node -e` guard from `.github/workflows/release.yml` across 5 `GITHUB_REF_NAME` cases | `0` / `1` | `v1.0.0` → exit `0`; `v0.9.0`, `v1.0.0-rc.1`, `""`, unset → exit `1` (`Tag mismatch`) |

Note: `npm publish` was **not** run, per strict review rules.

## Audit Findings
1. **`package.json` (`PASS`):**
   - `name: "spec-factory"`, `version: "1.0.0"`, `license: "MIT"`, `type: "module"`.
   - `repository` (`git+https://github.com/zeustriton/spec-factory.git`), `homepage` (`https://github.com/zeustriton/spec-factory#readme`), `bugs.url` (`https://github.com/zeustriton/spec-factory/issues`).
   - `publishConfig.access: "public"`.
   - `files: ["dist", "core", "README.md", "CHANGELOG.md", "LICENSE"]`.
   - `prepublishOnly: "npm run typecheck && npm run build && npm test && npm run validate"`.
   - `bin["spec-factory"]: "./dist/cli/index.js"`, `exports["."]: { types: "./dist/index.d.ts", default: "./dist/index.js" }` — all three target files verified present on disk and included in the tarball.
2. **`tsconfig.json` & `dist/cli/index.js` shebang (`PASS`):**
   - `tsconfig.json` sets `"newLine": "lf"`.
   - Raw bytes of `dist/cli/index.js` line 1: `23212f7573722f62696e2f656e76206e6f64650a` (`"#!/usr/bin/env node\n"`).
   - Entire `dist/cli/index.js` contains zero CR (`0x0d`) bytes (`DIST_CLI_TOTAL_CR: false`).
3. **`.github/workflows/release.yml` (`PASS`):**
   - Triggers strictly on `push.tags: ["v*"]`.
   - Least-privilege `permissions: { contents: read, id-token: write }`.
   - SHA-pinned actions matching `ci.yml`: `actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683` (`v4.2.2`) and `actions/setup-node@39370e3970a6d050c480ffad4ff0ed4d3fdee5af` (`v4.1.0`).
   - Fail-closed tag==version guard (`GITHUB_REF_NAME !== "v" + pkg.version` → `process.exit(1)`) verified live for matching, mismatched, prerelease, empty, and unset refs.
   - Runs `npm ci`, `typecheck && build && test && validate`, `npm audit --omit=dev`, and `npm publish --provenance --access public`.
   - Zero hardcoded secrets; `NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}` scoped to publish step only.
4. **Tarball Hygiene (`npm pack --dry-run`) (`PASS`):**
   - 113 files (`package.json`, `README.md`, `CHANGELOG.md`, `LICENSE`, `core/**`, `dist/**`).
   - Zero `tests/`, `changes/`, `.spec-factory/`, `.github/`, `.env`, root `HANDOFF.md`, or `.tgz` files. (`core/templates/handoff.md` and `core/templates/qa-report.md` are shipped reusable templates intentionally required by `init` / `new-change`.)
   - Automated regex scan across all 113 packed files returned `0` hits for personal paths (`roberto.puyo`, `PERUCOMPRAS`, `C:\Users\`, `/Users/`, `/home/`) and token patterns (`npm_`, `ghp_`, `github_pat_`, `AKIA`).
5. **`README.md` (`PASS`):**
   - Triple-backtick fences: `6` total (`L30/L39`, `L49/L91`, `L128/L162`), strictly balanced.
   - Honest `npx` note at line 129: `# Option A: Run directly via npx (after v1.0.0 publish completes on npmjs.com)` with GitHub clone/build fallback right below.
   - Accurate badges: `version-1.0.0`, `tests-85%20passing`, `Node-20%2B`, `gitleaks-0%20leaks`.
   - Roadmap marks `v1.0.0` `[x]` specifically as "Public npm release preparation".
6. **`tests/integration/v100.test.ts`, `CHANGELOG.md`, `docs/es/README.md` (`PASS`):**
   - `tests/integration/v100.test.ts` contains 4 independent AAA tests covering metadata/access/`prepublishOnly`/`bin`, `files` allowlist hygiene, `tsconfig.json` `newLine: "lf"` + raw `dist/cli/index.js` shebang bytes, and `release.yml` security invariants.
   - `CHANGELOG.md` adds an accurate `[1.0.0] - 2026-12-28` entry. `docs/es/README.md` updates heading and command header to `v1.0.0` with balanced Markdown (0 triple-backtick fences).
   - No production source files under `src/` or `core/` were modified in this change (`git status` confirmed only `CHANGELOG.md`, `README.md`, `docs/es/README.md`, `package.json`, `tsconfig.json`, `.github/workflows/release.yml`, `tests/integration/v100.test.ts`, and `changes/v1-0-0-npm-release/`).

## Test Quality Audit (`javascript-testing-best-practices`)
- [x] Tests are flat, independent, and follow **AAA** (*Arrange-Act-Assert*).
- [x] Negative / boundary / error-handling assertions are present (forbidden directories excluded from `files`, CR byte `13` absent from shebang header); tag-guard failure paths were also directly verified in QA.
- [x] No flaky timing or hidden global state dependencies.

## Non-Blocking Follow-Up Notes
- `package-lock.json` root `"version"` (lines 3 and 9) still reads `"0.6.0"` (pre-existing drift unrelated to this diff). Sync on next lockfile update via `npm install --package-lock-only`.
- `.github/workflows/release.yml` runs `typecheck`/`build`/`test`/`validate` explicitly and `npm publish` re-runs the same 4 commands via `prepublishOnly` (harmless defense-in-depth, minor duplicate CI time).
- If switching from `NPM_TOKEN` to npm **Trusted Publishing (OIDC)**, verify whether an unset/empty `NODE_AUTH_TOKEN` needs to be omitted from the publish step's `env:` block.
- `docs/es/README.md` line 43 cites `**81/81 tests pasando**, CI **5/5 verde**` inside the `v0.6.2 → v0.8.0` summary (historically accurate for `v0.8.0`; current suite is `85/85`).
- `tests/integration/v100.test.ts` checks `release.yml` using substring matching (`toContain`); optionally parse YAML structurally and execute the guard snippet for negative test cases in a future polish pass.

## Defects Found (Required if `FAIL`)
- None.
