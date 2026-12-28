# Tasks: v1.2.0 Core-First Profiles & Native .NET / Windows Support

**Change ID**: `v1-2-0-profiles-and-dotnet`

## Task Groups
- [x] Create `src/core/dotnet.ts` (`parseDotnetVulnerabilitiesJson`, `parseTasklistPids`, `checkWindowsOrphanMcpProcesses`, `runDotnetVulnScan`).
- [x] Add conditional native `dotnet-vuln` check inside `src/cli/commands/check-gate.ts`.
- [x] Add `--profile <core|security|full>` and `.NET`/Windows diagnostics to `src/cli/commands/doctor.ts` and `src/cli/index.ts`.
- [x] Update `core/templates/codebase-memory-guide.md` and sync `.spec-factory/templates/`.
- [x] Add `tests/integration/v120.test.ts`.
- [x] Bump `package.json` to `1.2.0` and update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.
- [x] Pass `typecheck`, `build`, `npm test`, `validate`, `doctor --profile core`, `npm audit --omit=dev`, `gitleaks`, fresh `sf-verifier-qa` `PASS`, and `check-gate --strict-trace`.
