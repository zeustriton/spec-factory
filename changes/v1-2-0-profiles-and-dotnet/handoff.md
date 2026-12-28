# Session Handoff

**Change / Feature**: `v1-2-0-profiles-and-dotnet`
**From Role**: `builder`
**Builder Session**: `e268314a-221a-4396-bd7d-13856a481e0b`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `feat/v1-2-0-profiles-and-dotnet`
**Status**: `Ready for QA`

## Summary of Changes
- `src/core/dotnet.ts` — new native `.NET / C#` & Windows diagnostic helper (`parseDotnetVulnerabilitiesJson`, `parseTasklistPids`, `checkWindowsOrphanMcpProcesses`, `runDotnetVulnScan`) using `spawnCrossPlatform` with `shell: false`; read-only `tasklist` check (never terminates processes per `LLM06`); validates JSON object shape and fails closed on non-zero exit codes or empty/invalid stdout.
- `src/cli/commands/doctor.ts` — added `DoctorProfile` (`core` | `security` | `full`), `parseDoctorProfile`, `.NET` diagnostic group (`dotnet`, `csharp-ls`, Windows `cbm-orphans`), `coreReady` JSON field, and concise `Core runtime: READY (node + git) — 0 external tools required...` footer.
- `src/cli/commands/check-gate.ts` — exported `runDotnetVulnCheck` and wired it into both `trivial` and `standard`/`critical` audit sections when `detectDotnetProject(projectRoot)` is true; fails closed on Critical/High NuGet vulnerabilities, non-zero exit codes, or empty/unparseable JSON with sanitized truncated `stderr`.
- `src/cli/index.ts` — added `--profile <profile>` (default `full`) on `doctor` with error handling returning exit code `1` on invalid profiles.
- `core/templates/codebase-memory-guide.md` & `.spec-factory/templates/codebase-memory-guide.md` — documented `csharp-ls`, native `dotnet list package --vulnerable --include-transitive`, and `spec-factory doctor --profile core` + manual `Stop-Process -Name codebase-memory-mcp` cleanup (synced via `spec-factory sync`).
- `tests/integration/v120.test.ts` — 8 integration/unit tests covering `FR-001` through `FR-005` (profile filtering, invalid profiles, `.NET` + read-only Windows orphan checks, NuGet JSON parsing incl. non-object rejection, tasklist CSV parsing, `dotnet-vuln` pass/fail/skip/non-zero/empty/invalid cases, conditional `evaluateGate` invocation, and template sync alignment).
- `package.json`, `CHANGELOG.md`, `README.md`, `docs/es/README.md` — bumped to `1.2.0` and documented all `v1.2.0` features (102 passing tests badge).

## Commands Executed & Real Output
- `npm run typecheck` → exit `0`
- `npm run build` → exit `0`
- `node dist/cli/index.js sync` → exit `0` (`[update] .spec-factory/templates/codebase-memory-guide.md`)
- `npm test` → exit `0` (`16 passed (16)`, `102 passed (102)`)
- `node dist/cli/index.js validate` → exit `0` (`Validation passed: 5 roles, 2 workflows, 12 templates.`)
- `node dist/cli/index.js --version` → `1.2.0`
- `node dist/cli/index.js doctor --profile core` → exit `0` (detected 2 live `codebase-memory-mcp.exe` PIDs read-only, zero noisy optional tool warnings)
- `node dist/cli/index.js doctor --profile security` → exit `0` (core + 5 security scanners only)
- `npm audit --omit=dev` → exit `0` (`found 0 vulnerabilities`)

## Edge Cases Covered
- Invalid `--profile` throws with exit code `1` (fail closed).
- `parseDotnetVulnerabilitiesJson` rejects non-object JSON payloads (`[]`, `null`) and parses both `topLevelPackages` and `transitivePackages`.
- `runDotnetVulnCheck` skips cleanly on `ENOENT` (no `dotnet` SDK installed), fails closed on non-zero exit with empty stdout, fails closed on exit `0` with empty/invalid JSON, strips ANSI/control characters and truncates `stderr` excerpts to 200 chars.
- `checkWindowsOrphanMcpProcesses` skips cleanly on non-`win32` platforms and never invokes `taskkill` or `Stop-Process` (`LLM06`).
- `doctor --profile security` excludes perf scanner `k6` and returns only the 5 security scanners.
- Non-.NET repos never execute `dotnet list package` inside `check-gate`.

## Known Risks / Open Questions
- `osv-scanner` and `semgrep` are not installed in this local Windows environment (CI covers full multi-OS verification and `gitleaks` runs locally on staged changes).
- Notice `package-lock.json` root version field remains from prior release history (`0.6.0` note); out of scope for `v1.2.0`.

## Exact Next Step
Run a fresh independent `sf-verifier-qa` session to adversarially review all `v1.2.0` changes against `changes/v1-2-0-profiles-and-dotnet/delta-spec.md` (`FR-001`–`FR-006`), verify tests/validate/audit/gitleaks, and write `changes/v1-2-0-profiles-and-dotnet/qa-report.md` with distinct `Reviewer Session` and `**Verdict**: \`PASS\`` or `**Verdict**: \`FAIL\``.
