---
change_id: "v0-6-dotnet-detect-multistack-gate"
mode: brownfield
skip_specs: false
status: approved
---

# Delta Spec: Auto .NET Detection, Multi-Stack `check-gate` & v0.6.0 Public Release

## Why
1. Indirect pointers in `AGENTS.md` / `CLAUDE.md` save tokens on universal rules, but smaller models can skip reading them. Auto-detecting `.NET / C#` repos (`*.sln`, `*.slnx`, `*.csproj`) lets `spec-factory` inject the 3 concise `.NET` caveats **only where they apply** (zero extra tokens for JS/Python/Go repos).
2. `check-gate` previously only audited `npm` (`package-lock.json`) and rejected valid `**Reviewer Session ID**:` labels.
3. `package.json`, `README.md`, `docs/es/README.md`, and `CHANGELOG.md` lagged behind actual shipped features (`v0.2`–`v0.5.1`).

## Impact
- `src/adapters/render.ts` — adds `detectDotnetProject(targetDir)` and optional `{ isDotnet?: boolean }` parameter to `renderManagedGuide()`.
- `src/adapters/{claude,codex,opencode,orca,cursor}.ts` — pass `{ isDotnet: detectDotnetProject(targetDir) }` when rendering managed guides.
- `src/cli/commands/check-gate.ts` — accepts `**Reviewer Session**:` and `**Reviewer Session ID**:`; adds optional `osv-scanner` multi-ecosystem dependency check when installed (skipping cleanly when absent).
- `package.json` — bumps version from `0.1.0` to `0.6.0`.
- `CHANGELOG.md`, `README.md`, `docs/es/README.md` — accurate public docs, badges, CLI reference, and roadmap.
- `tests/integration/v06.test.ts` — AAA tests covering `.NET` detection, zero-bloat non-.NET guide, `Reviewer Session ID` parsing, and `osv-scanner` skip/handling.

## ADDED Requirements
- **`detectDotnetProject(targetDir)`** returns `true` when `*.sln`, `*.slnx`, or `*.csproj` exists in `targetDir` (shallow scan up to depth 2, ignoring `node_modules`, `.git`, `dist`, `bin`, `obj`).
- **Auto-injected `.NET` rule block**: when `isDotnet` is `true`, `renderManagedGuide()` appends the 3 concise `codebase-memory-mcp` `.NET / C#` caveats inline (no Roslyn, `search_code` timeouts, memory/Windows orphaned processes + `dotnet build` fallback).
- **`osv-scanner` check in `check-gate`**: runs when `osv-scanner` is available on `PATH` and reports multi-ecosystem vulnerabilities cleanly.
- **`CHANGELOG.md`** documents `v0.1.0` through `v0.6.0`.

## MODIFIED Requirements
- **`REVIEWER_SESSION_REGEX`** in `check-gate.ts` matches both `**Reviewer Session**:` and `**Reviewer Session ID**:`.
- **`package.json`** version is `0.6.0`.
- **`README.md` and `docs/es/README.md`** reflect shipped commands, security tools, `.NET` auto-detection, exact test count, and completed roadmap items `v0.1`–`v0.6`.

## Security & Trust Boundaries (OWASP)
- **No blind bypasses (`A02:2025` / `A03:2025`)**: `osv-scanner` runs with `shell: false`, explicit timeout, and fails the gate when critical/high/any reported vulnerabilities are detected (JSON parsed fail-closed).
- **Bounded filesystem scan (`A10:2025`)**: `detectDotnetProject()` caps directory recursion at depth 2 and skips heavy build/dependency folders.
- **Token efficiency (`LLM10`)**: non-.NET repos receive zero extra lines in `AGENTS.md` / `CLAUDE.md`.
