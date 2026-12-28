# Delta Spec: v1.2.0 Core-First Profiles & Native .NET / Windows Support

**Change ID**: `v1-2-0-profiles-and-dotnet`
**Mode**: `brownfield`
**Status**: `Ready for QA`
**Owner**: `spec-architect`

## Summary
Address adversarial criticisms #3 (external toolchain sprawl) and #5 (`.NET / C#` & Windows friction):
1. Add `--profile core | security | full` to `doctor`, clearly distinguishing required core runtime (`node` + `git`) from optional enhancements — so a clean Node+Git machine reports zero missing required tools.
2. Add native `.NET / C#` & Windows diagnostics (`src/core/dotnet.ts`): `dotnet --version`, `csharp-ls` Roslyn LSP detection, read-only Windows `codebase-memory-mcp.exe` orphan process check (never kills processes automatically), and native NuGet vulnerability scanning (`dotnet list package --vulnerable --include-transitive --format json`) inside `check-gate` when a `.NET` project is detected.

## ADDED Requirements
- **FR-001 (Doctor profiles):** Add `--profile <core|security|full>` (default `full` for backwards compatibility with existing scripts) to `doctor`:
  - `core`: checks only `node`, `git`, local workspace engine artifacts, and `.NET` diagnostics when a `.NET` repo is detected (fast, zero noisy warnings for optional scanners/harnesses/upstream engines).
  - `security`: `core` plus security scanners (`gitleaks`, `semgrep`, `pre-commit`, `osv-scanner`, `trivy`).
  - `full`: all groups (`runtime`, `engine`, `workspace`, `dotnet` when detected, `mcp`, `harness`, `scanner`).
  - Always prints a concise `Core runtime` summary confirming `0 external binaries required` when `node` and `git` are ready.
- **FR-002 (Native `.NET` helper `src/core/dotnet.ts`):** Provide `parseDotnetVulnerabilitiesJson`, `parseTasklistPids`, `checkWindowsOrphanMcpProcesses` (read-only `tasklist` with `shell: false`, never terminates processes per `LLM06`), and `runDotnetVulnScan`.
- **FR-003 (Native `dotnet-vuln` check in `check-gate`):** When `audit` is enabled AND `detectDotnetProject(projectRoot)` is true, run `dotnet list package --vulnerable --include-transitive --format json` via `spawnCrossPlatform` (`shell: false`). Fail on `Critical` or `High` NuGet vulnerabilities; skip cleanly if `dotnet` is missing on `PATH`; surface sanitized truncated `stderr` on unparseable failures.
- **FR-004 (`.NET` & Windows diagnostics in `doctor`):** When a `.NET` project is detected (or on Windows with `codebase-memory-mcp.exe` processes running), report `dotnet`, optional `csharp-ls` (Roslyn LSP companion), and read-only `cbm-orphans` count/PIDs with manual cleanup hint (`Stop-Process -Name codebase-memory-mcp`).
- **FR-005 (Guide update):** Add native `dotnet list package --vulnerable --include-transitive` and Windows orphan cleanup command to `core/templates/codebase-memory-guide.md` and sync `.spec-factory/templates/codebase-memory-guide.md`.

## MODIFIED Requirements
- **FR-006 (Release alignment):** Bump `package.json` to `1.2.0` and update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.

## REMOVED Requirements
- None.

## Non-Goals
- Automatically killing `codebase-memory-mcp.exe` processes (`LLM06`).
- Adding new runtime npm dependencies.
- Requiring `.NET` SDK or `osv-scanner` on non-.NET repos.

## Trust Boundaries & Risks
- **OWASP A03:2025 (Supply Chain):** Native `dotnet-vuln` catches vulnerable transitive NuGet packages directly via the official .NET SDK without external third-party scanners.
- **OWASP A05:2025 (Command Injection):** All `dotnet` and `tasklist` calls execute via `spawnCrossPlatform` with `shell: false` and explicit timeouts.
- **OWASP LLM06 (Excessive Agency):** Orphan process check is strictly read-only and prints a manual command for the user.
- **OWASP A10:2025 (Fail Closed):** Invalid `--profile` throws with exit `1`; unparseable `dotnet` JSON with non-zero exit fails cleanly with sanitized truncated `stderr`.
