# Technical Plan: v1.2.0 Core-First Profiles & Native .NET / Windows Support

**Change ID**: `v1-2-0-profiles-and-dotnet`
**Author Role**: `system-architect`

## Minimal Changes
1. **`src/core/dotnet.ts` (new):**
   - `parseDotnetVulnerabilitiesJson(raw)`: parses NuGet `--format json` output (`projects[].frameworks[].topLevelPackages[]` & `transitivePackages[]`), counting `Critical` and `High` severities (case-insensitive) plus total vulnerabilities.
   - `parseTasklistPids(csvOutput)`: parses Windows `tasklist /FO CSV /NH` lines safely, returning numeric PIDs only.
   - `checkWindowsOrphanMcpProcesses()`: read-only `tasklist /FI "IMAGENAME eq codebase-memory-mcp.exe" /FO CSV /NH` via `spawnCrossPlatform` (Windows only; returns empty list on POSIX).
2. **`src/cli/commands/check-gate.ts`:**
   - Reuse `detectDotnetProject` from `../../adapters/render.js` and `parseDotnetVulnerabilitiesJson` from `../../core/dotnet.js`.
   - Call `runDotnetVulnCheck(projectRoot)` only when `shouldAudit && detectDotnetProject(projectRoot)`.
   - Skip cleanly on `ENOENT`; fail on `Critical`/`High` NuGet vulns; sanitize truncated `stderr` on parse failures.
3. **`src/cli/commands/doctor.ts`:**
   - Export `DoctorProfile = "core" | "security" | "full"` and `parseDoctorProfile(raw)`.
   - Add `"dotnet"` group (`dotnet`, `csharp-ls`, and read-only `cbm-orphans` when on Windows and processes found).
   - Filter groups by `profile` (`core`: `runtime` + `workspace` + `dotnet` if `.NET`; `security`: `core` + `scanner` security subset; `full`: all).
   - Print concise `Core runtime` summary confirming `0 external binaries required` when `node` + `git` are ready, and label optional groups clearly.
4. **`src/cli/index.ts`:**
   - Add `--profile <profile>` option to `doctor` (default `"full"`).
5. **`core/templates/codebase-memory-guide.md` (+ sync):**
   - Add native `dotnet list package --vulnerable --include-transitive` and Windows cleanup command.
6. **Tests & Docs:**
   - `tests/integration/v120.test.ts` covering `parseDoctorProfile`, `doctor --profile core` speed & zero noise, `parseDotnetVulnerabilitiesJson`, `parseTasklistPids`, `check-gate` skipping `dotnet-vuln` on non-.NET repos & running on `.NET` repos.
   - Bump `package.json` (`1.2.0`), update `CHANGELOG.md`, `README.md`, `docs/es/README.md`.

## Trade-offs
| Option | Pros | Cons | Decision |
| :--- | :--- | :--- | :--- |
| Keep `doctor` default `full` + add `--profile core\|security\|full` | 100% backwards-compatible with `v080.test.ts` and CI scripts | Users opt into `--profile core` | **Selected** |
| Read-only `cbm-orphans` warning | Zero surprise process kills (`LLM06`) | User runs cleanup manually | **Selected** |
| Run `dotnet-vuln` only when `.sln`/`.slnx`/`.csproj` detected | Zero cost for JS/Python/Go repos; native NuGet coverage for `.NET` | Requires `dotnet` SDK to scan | **Selected** |
