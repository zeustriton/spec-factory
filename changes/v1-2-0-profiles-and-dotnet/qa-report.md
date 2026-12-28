# Independent QA Report

**Change / Feature**: `v1-2-0-profiles-and-dotnet`
**Reviewer Session**: `a3273004-2860-4875-86cf-a28becb4d60e`
**Builder Session**: `e268314a-221a-4396-bd7d-13856a481e0b`
**Review Round**: `2` (Round 1 `FAIL` defects resolved and independently re-verified)
**Verdict**: `PASS`

## Verification Evidence
| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| Typecheck | `npm run typecheck` | `0` | Passed (`tsc -p tsconfig.json --noEmit`) |
| Build | `npm run build` | `0` | Passed (`tsc -p tsconfig.json`) |
| Unit / Integration Tests | `npm test` | `0` | `16 passed (16)` files, `102 passed (102)` tests |
| Core & Drift Validation | `node dist/cli/index.js validate` | `0` | `Validation passed: 5 roles, 2 workflows, 12 templates.` |
| Version Check | `node dist/cli/index.js --version` | `0` | `1.2.0` *(Round 1)* |
| Doctor (`core`) | `node dist/cli/index.js doctor --profile core` | `0` | Runtime (`node`, `git`), read-only `cbm-orphans` (2 live PIDs), workspace only; zero `engine`/`mcp`/`harness`/`scanner` *(Round 1)* |
| Doctor (`security`) | `node dist/cli/index.js doctor --profile security` | `0` | `core` + exact 5 scanners (`gitleaks`, `semgrep`, `pre-commit`, `osv-scanner`, `trivy`; excludes `k6`) *(Round 1)* |
| Doctor (`full` JSON) | `node dist/cli/index.js doctor --profile full --json` | `0` | All 7 groups (`runtime`, `dotnet`, `engine`, `workspace`, `harness`, `mcp`, `scanner` incl. `k6`), `coreReady: true` *(Round 1)* |
| Doctor (invalid profile) | `node dist/cli/index.js doctor --profile invalid-profile` | `1` | `Error: Invalid doctor profile 'invalid-profile'. Valid values: core, security, full` *(Round 1)* |
| Runtime Dependency Audit | `npm audit --omit=dev` | `0` | `found 0 vulnerabilities` |
| Secret Scan | `gitleaks dir --no-banner .` | `0` | `scanned ~1159449 bytes (1.16 MB) in 86.9ms`, `no leaks found` |
| Adversarial Parser Probe (Round 2) | `node --input-type=module -` against `dist/core/dotnet.js` | `0` | All 13 malformed/boundary cases behaved fail-closed (details below) |
| Live `.NET` Probe (root `.csproj` w/ `Newtonsoft.Json` `12.0.1`) | `dotnet list package --vulnerable --include-transitive --format json` (SDK `10.0.405`) | `0` | Valid JSON with `severity: "High"` under `topLevelPackages` *(Round 1)* |

## Round 2 Adversarial Parser Probe Results
All 13 cases executed against compiled `dist/core/dotnet.js`:
- `{"projects":"oops"}` → throws `Invalid dotnet vulnerability JSON payload (projects must be an array)`
- `{"projects":null}` → throws `Invalid dotnet vulnerability JSON payload (projects must be an array)`
- `{"projects":[null]}` → throws `Invalid dotnet vulnerability JSON payload (project entry must be an object)`
- `{"projects":[{"frameworks":"bad"}]}` → throws `Invalid dotnet vulnerability JSON payload (frameworks must be an array)`
- `{"projects":[{"frameworks":[{"topLevelPackages":null}]}]}` → throws `Invalid dotnet vulnerability JSON payload (topLevelPackages must be an array)`
- `{"projects":[{"frameworks":[{"transitivePackages":[{"vulnerabilities":{}}]}]}]}` → throws `Invalid dotnet vulnerability JSON payload (vulnerabilities must be an array)`
- `{"version":1,"problems":[{"level":"ERROR","text":"Failed"}],"projects":[]}` → throws `dotnet vulnerability scan reported error(s): Failed`
- `{"version":1,"problems":[{"level":"warning","text":"Minor"}],"projects":[]}` → returns `0` vulns (warnings do not false-fail)
- `{"version":1,"problems":"bad"}` → throws `Invalid dotnet vulnerability JSON payload (problems must be an array)`
- Unknown (`"Severe"`), missing (`{}`), and numeric (`4`) severities → counted in `unknown: 1` (and `runDotnetVulnCheck` fails closed on `summary.unknown > 0`)
- Clean valid payload (`projects: [{ frameworks: [{ framework: "net8.0", topLevelPackages: [] }] }]`) → `total: 0, unknown: 0`

## Requirement Traceability (`FR-001` – `FR-006`)
| Requirement | Status | Evidence |
| :--- | :---: | :--- |
| `FR-001` (Doctor profiles) | `PASS` | `src/cli/commands/doctor.ts:13-39,55-240`, `src/cli/index.ts:92-105`; verified live for `core`, `security`, `full`, and `invalid-profile` (exit `1`). Prints `Core runtime: READY (node + git) — 0 external tools required...`. |
| `FR-002` (`src/core/dotnet.ts`) | `PASS` | `assertObject`/`assertOptionalArray` validate root, `problems`, `projects`, `frameworks`, `topLevelPackages`, `transitivePackages`, and `vulnerabilities`; `problems` entries with `level: "error"` fail closed; unknown/missing severities tracked in `summary.unknown`; `maxBuffer: 10 * 1024 * 1024`; `shell: false`, hardcoded args, explicit timeouts (`5s`/`60s`); read-only `tasklist` (zero auto-kill per `LLM06`). |
| `FR-003` (`dotnet-vuln` in `check-gate`) | `PASS` | `src/cli/commands/check-gate.ts:293-356,508-511,723-726`: runs only when `audit` is enabled and `detectDotnetProject(projectRoot)` is true; fails closed on `critical`, `high`, or `unknown` severities, NuGet `problems` errors, non-zero exit, empty/invalid JSON; strips ANSI CSI sequences (`[31m`) via `\u001b\[[0-9;?]*[ -/]*[@-~]`; labels exit-`0` parse failure excerpt as `(output: ...)`; skips cleanly on `ENOENT`. |
| `FR-004` (`.NET` & Windows diagnostics in `doctor`) | `PASS` | `src/cli/commands/doctor.ts:72-118`: detects `dotnet` & `csharp-ls` when `isDotnet` is true; on `win32` reports live `cbm-orphans` (`2 running codebase-memory-mcp.exe PID(s): 30664, 60164`) with read-only manual hint `Cleanup manually if idle: Stop-Process -Name codebase-memory-mcp`. |
| `FR-005` (`codebase-memory-guide.md` sync) | `PASS` | `core/templates/codebase-memory-guide.md` and `.spec-factory/templates/codebase-memory-guide.md` match identically, contain `csharp-ls`, `dotnet list package --vulnerable --include-transitive`, `spec-factory doctor --profile core`, and `Stop-Process -Name codebase-memory-mcp`; `validate` passed. |
| `FR-006` (`1.2.0` release alignment) | `PASS` | `package.json` (`1.2.0`), `.spec-factory/manifest.json` (`toolVersion: "1.2.0"`), `CHANGELOG.md` (`[1.2.0] - 2026-12-28`), `README.md` (`1.2.0`, `tests-102%20passing` matches `102 passed (102)`), and `docs/es/README.md` (`v1.2.0`). Zero broken fences, zero private paths/tokens/emails in changed files. |

## Resolution of Round 1 Blocking Defects
1. **`src/core/dotnet.ts` shape validation & unknown severity:** Resolved and verified via unit tests and 13 live adversarial probes.
2. **`src/core/dotnet.ts` NuGet schema v1 `problems[]` handling:** Resolved and verified (`level: "error"` fails closed case-insensitively; warnings remain non-fatal).
3. **Round 1 Low fixes included:** `sanitizeStderrExcerpt` now strips ANSI CSI sequences (including `[31m`), exit-`0` parse failure excerpt uses `(output: ...)`, and `maxBuffer` raised to `10 MB`.

## Security Review Summary
- **OWASP A05:2025 (Command Injection):** `shell: false` enforced by `spawnCrossPlatform` (`src/core/platform.ts:182`); hardcoded arg arrays and explicit timeouts on `tasklist` (`5s`) and `dotnet` (`60s`).
- **OWASP LLM06 (Excessive Agency):** Zero `taskkill`, `Stop-Process`, or auto-install execution paths.
- **OWASP A10:2025 (Fail Closed):** Invalid `--profile`, malformed JSON/shapes, NuGet `problems` errors, unknown/missing severities, non-zero exit, and empty stdout all fail closed.
- **Local scanner availability:** `gitleaks` (`8.30.1`) passed with `0` leaks; `semgrep` and `osv-scanner` are not installed in this local Windows environment (CI matrix covers full multi-OS verification).

## Test Quality Audit (`javascript-testing-best-practices`)
- [x] Tests are flat, independent, and follow **AAA** (*Arrange-Act-Assert*).
- [x] Negative / boundary / error-handling paths (`A10:2025`) are tested (including non-array `projects`, `null` entries, `problems[]` errors, unknown/missing severity, and ANSI `[31m` stripping).
- [x] No flaky timing or hidden global state dependencies (`afterEach` restores mocks and cleans temp dirs).

## Non-Blocking Notes (Future Polish)
- `src/core/dotnet.ts:57-58` — if `problem.level` or `problem.text` is a non-string, `.trim()` throws `TypeError`, which `runDotnetVulnScan` catches and fails closed (`kind: "error"`). Safe, though direct callers of `parseDotnetVulnerabilitiesJson` would see a raw `TypeError`.
- `src/core/dotnet.ts:143-152` & `src/cli/commands/check-gate.ts:508,723` — repos with `.csproj` only at depth 1–2 and no root `.sln`/`.csproj` exit `1` from `dotnet list package` (fails closed safely; future enhancement could pass detected target path(s)).
- `src/cli/index.ts:131,136` & `docs/es/README.md:34` — CLI help description and ES command summary mention `npm audit` / `osv-scanner` without naming `dotnet-vuln`.
- `src/cli/commands/doctor.ts:239` — returns `nodeOk ? 0 : 1` when `git` is missing (`coreReady: false`), matching pre-existing documented behavior.
