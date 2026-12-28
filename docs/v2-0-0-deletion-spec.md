# `spec-factory v2.0.0` — Simplification & Deletion Specification

**Status**: `Approved Direction — Ready for Implementation`
**Backup Tag**: `backup-v1.2.0` (`a548992` — intact full `v1.2.0` codebase preserved on GitHub)
**Pilot Branch**: `experiment/v2-minimal` (`dfd5ad5`)

## Core Value Proposition
> **`spec-factory v2.0.0` turns a single-file spec into an executable PR gate (real git diff + real test execution + native/baseline security audit), with zero repo noise and zero mandatory external frameworks.**

## What Gets Deleted in `v2.0.0` (7 Decisions)

| # | Removed from `v2.0.0` | Exact Scope / Files to Remove | Rationale (Measured Dogfooding Evidence) |
| :- | :--- | :--- | :--- |
| 1 | **Heavy `v1.2.0` scaffolding & duplicate flow** | Default `init --mode brownfield` generating `.opencode/` (11 files), `.claude/`, `.agents/`, `.cursor/`, `.orca/`, `.spec-factory/` (14+ files), and `changes/<slug>/` with 4–6 templates; duplicate `check-gate` + `archive` as the default path. (`src/adapters/{claude,codex,cursor,opencode,orca}.ts`, `src/cli/commands/{sync,validate,archive}.ts`, extra templates under `core/templates/`) | Real-world dogfooding showed 25–47 generated meta files pollute team PRs and turn a 5-minute fix into manual Markdown ceremony (`handoff.md` + `qa-report.md` + `security-checklist.md`). Replaced by **1 concise guide file + `.specs/<slug>.md`** (with `--local` git exclude). |
| 2 | **`dotnet-vuln` execution on legacy `.NET Framework`** | Remove any expectation of running `dotnet test` or `dotnet list package` against legacy `packages.config` / `Microsoft.WebApplication.targets` solutions. Keep only `inspectDotnetProjects()` so legacy repos skip cleanly and point to `osv-scanner` / MSBuild. | Real test on a legacy `.NET Framework` solution failed with `MSB4019` on `.NET SDK 10.0.405`, whereas `osv-scanner 2.8.1` scanned `packages.config` in **230 ms** and caught **5 real CVEs (2 High, 3 Medium)**. |
| 3 | **`bmad-method` from core** | Remove `[passthrough]` engine entry, `bmad-method` doctor/status expectations, and `ux --from-bmad` coupling (`src/cli/commands/ux.ts`, `core/templates/ux-spec.md`, `bmad-method` entry in `src/core/engines.ts`). | Do not promise a BMAD workflow in core when users may not have it installed. Users who want BMAD run `bmad-method` directly (`install \| update \| status`). |
| 4 | **`openspec` from core** | Remove OpenSpec bridge, `doctor`, and `schemas` wrapper from core (`src/engines/bridges.ts`, `src/cli/commands/{engine,delegate}.ts`, `openspec` entry in `src/core/engines.ts`). | Never require an `openspec/` root. Users who want OpenSpec run `openspec` directly alongside `spec-factory verify`. |
| 5 | **`specify` (GitHub Spec Kit) from core** | Remove `specify` bridge/delegate/doctor coupling from core (`specify` entry in `src/core/engines.ts`). | Upstream `specify` (`0.16.5.dev0`) moves fast; leave it as an optional standalone external tool. |
| 6 | **Unbaselined CVE hard blocks in gate/archive** | Replace "fail on any pre-existing CVE" with **explicit baseline auditing (`--audit-baseline <file>`)**: known pre-existing CVEs are reported as actionable baseline items while **new** High/Critical CVEs fail closed. | Real legacy repos carry pre-existing NuGet/npm CVEs; blocking every unrelated bug fix forces teams to pass `--no-audit` and lose all visibility. |
| 7 | **Noisy missing optional tool exits in `doctor` / `bootstrap`** | Degrade missing optional scanners (`semgrep`, `pre-commit`, `trivy`, `k6`) to **informational** (never returning exit code `2` when only optional tools are absent). | On Windows, missing optional scanners created alarm fatigue; only required runtime (`node >=20` + `git`) should drive failure exit codes. |

## What Stays (The Lean `v2.0.0` Core)

- **4 CLI commands:** `init [--local] [--tool agents|claude|cursor]`, `new <slug> [--trivial]`, `verify [slug] [--cmd] [--save-cmd] [--scope working|staged|branch] [--audit-baseline] [--pr-summary]`, `list`, plus informational `doctor [--profile core|security|full]` and interactive `[y/N]` `bootstrap` (opt-in only, `OWASP LLM06`).
- **Cross-platform foundation:** `src/core/platform.ts` (`shell: false`, safe `.cmd` / `npm-cli.js` execution, CRLF-safe hashing).
- **Real `.NET` awareness:** `src/core/dotnet.ts` (`inspectDotnetProjects`, SDK-only `dotnet-vuln` & targeted `dotnet test <TestProject.csproj>`, honest legacy `.NET Framework` skip, read-only Windows `codebase-memory-mcp.exe` orphan check).
- **Real executable evidence:** `verify` defaults to `working` scope, is **strict-by-default** (fails `UNVERIFIED` when logic changes without a passing test/build command), supports quoted args safely (`shell: false`), saves local trusted commands inside `<git-dir>/spec-factory-config.json` via `--save-cmd`, and isolates status per worktree (`--git-dir`).
- **Reusable GitHub Action:** `.github/actions/verify/action.yml` (`--scope branch --strict --pr-summary`).
- **Baseline-aware native security:** `npm audit --omit=dev`, SDK `dotnet-vuln`, optional `osv-scanner` (vital for legacy `packages.config`), and optional `gitleaks` (`--redact`).

## Migration & Safety Plan (for Next Execution Session)
1. Confirm `backup-v1.2.0` tag remains intact on GitHub for any user who prefers the `v1.2.0` multi-tool scaffold.
2. Promote `v2` commands to top-level (`init`, `new`, `verify`, `list`, `doctor`, `bootstrap`).
3. Remove the deleted files listed in items #1–#5 above and update `src/index.ts`, `package.json` (`2.0.0`), `README.md`, `docs/es/README.md`, `CHANGELOG.md`, and `STABILITY.md`.
4. Add unit/integration tests for baseline-aware auditing and clean informational exits in `doctor`/`bootstrap`.
5. Run fresh independent `sf-verifier-qa` review, `typecheck`, `build`, `npm test`, `npm audit --omit=dev`, `gitleaks`, and multi-OS CI before merging to `main` and publishing `2.0.0`.
