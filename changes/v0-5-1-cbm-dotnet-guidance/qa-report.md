# QA Verification Report

**Change / Feature**: `v0-5-1-cbm-dotnet-guidance`
**Reviewer Role**: `sf-verifier-qa` (independent session, Author != Reviewer)
**Reviewer Session**: `a05b11c2-eaa5-4291-b9e5-1ebdebe2cc02`
**Date**: `2026-12-28`
**Verdict**: `PASS`

## Verification Evidence

| Command | Exit Code | Result |
| --- | --- | --- |
| `npm run typecheck` | `0` | `tsc -p tsconfig.json --noEmit` succeeded with no errors |
| `npm run build` | `0` | `tsc -p tsconfig.json` succeeded with no errors |
| `npm test` | `0` | `Test Files 8 passed (8)`, `Tests 44 passed (44)` (12.04s) |
| `npm audit --omit=dev` | `0` | `found 0 vulnerabilities` |

## Acceptance Criteria Review

1. **`core/templates/codebase-memory-guide.md`**: **PASS**
   - Documents the default `codebase-memory-mcp` token-efficiency rule (query symbols, call graphs, and module boundaries before broad `grep` scans or full-file reads; load templates on demand).
   - Documents all 3 `.NET / C#` limitations:
     1. No Roslyn compiler (semantic blind spots for LINQ, reflection, `dynamic`, source generators, advanced attributes, NuGet DLLs).
     2. `search_code` timeouts (~120 s) on very large C# files.
     3. Memory growth in long-running `stdio` sessions (OOM risk) and Windows/.NET path quirks / orphaned `codebase-memory-mcp.exe` processes.
   - Documents the `dotnet build` / compiler diagnostics and Roslyn-native MCP / C# LSP fallback, bounded `rg -n` searches for large files, and session restart / orphaned process checks.
2. **`renderManagedGuide()` in `src/adapters/render.ts`**: **PASS**
   - Renders exactly **10 lines** (`<= 20` limit).
   - References both `codebase-memory-mcp` and `codebase-memory-guide.md` on the `.Save tokens` rule line.
3. **Role reminders**: **PASS**
   - `core/roles/builder.md` (rule 4) concisely instructs querying `codebase-memory-mcp` before broad greps or full-file reads and points `.NET / C#` repos to `.spec-factory/templates/codebase-memory-guide.md`.
   - `core/roles/spec-architect.md` (rule 5) concisely instructs querying `codebase-memory-mcp` first for brownfield repos and reviewing `.spec-factory/templates/codebase-memory-guide.md` for `.NET / C#`.
4. **Scope & hygiene**: **PASS**
   - Documentation-only change plus one integration test assertion block (`git diff --stat`: 4 modified files, 23 insertions / 2 deletions; new `core/templates/codebase-memory-guide.md`).
   - No runtime dependencies, shell commands, or network access added.
   - No files under `src/`, `core/`, `tests/`, or `package.json` were modified by QA.

## Test Quality Audit Checklist

- [x] New test in `tests/integration/v05.test.ts` (`scaffolds on-demand codebase-memory-guide.md with the 3 .NET/C# caveats`) follows **AAA** structure (Arrange temp dir, Act `runInit`, Assert exit code, file existence, and required content).
- [x] Existing test (`keeps AGENTS.md / CLAUDE.md managed guide compact for low token usage`) verifies `<= 20` line budget, `codebase-memory-mcp`, `codebase-memory-guide.md`, and `check-gate`.
- [x] Tests are isolated using a temporary directory cleaned up in `afterEach`.
- [x] Assertions are specific and verify all key guide terms (`Roslyn`, `search_code`, `Memory growth`, `dotnet build`).
- [x] All 44/44 tests across 8 test files pass deterministically.
