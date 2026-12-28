---
change_id: "v0-5-1-cbm-dotnet-guidance"
mode: brownfield
skip_specs: false
status: approved
---

# Delta Spec: `codebase-memory-mcp` Usage & .NET / C# Caveats (v0.5.1)

## Why
Teams should use `codebase-memory-mcp` by default to reduce per-turn token usage, **without** blindly trusting it on `.NET / C#` repositories where three concrete limitations exist (no Roslyn semantic model, `search_code` timeouts on giant C# files, and memory growth / Windows orphaned processes).

## Impact
- `core/templates/codebase-memory-guide.md` — new on-demand guide documenting the token-saving workflow and the 3 `.NET / C#` limitations + Roslyn/`dotnet build` fallback.
- `src/adapters/render.ts` — points `renderManagedGuide()` to `codebase-memory-guide.md` for `.NET` repos while staying compact (`<= 20` lines).
- `core/roles/builder.md` & `core/roles/spec-architect.md` — one-line reminder to query `codebase-memory-mcp` first and consult `codebase-memory-guide.md` in `.NET / C#`.
- `tests/integration/v05.test.ts` — verifies progressive disclosure and `.NET / C#` caveat scaffolding.

## ADDED Requirements
- **`init` scaffolds `.spec-factory/templates/codebase-memory-guide.md`** containing the default `codebase-memory-mcp` token-efficiency rule, all 3 `.NET / C#` limitations (no Roslyn, `search_code` timeouts, memory/Windows orphaned processes), and the `dotnet build` / Roslyn fallback.

## MODIFIED Requirements
- **`renderManagedGuide()`** references `codebase-memory-guide.md` for `.NET` while remaining `<= 20` lines (progressive disclosure — zero bloat for non-.NET repos).
- **Builder and Spec Architect roles** explicitly instruct agents to query `codebase-memory-mcp` before broad greps or full-file reads.

## Security & Trust Boundaries (OWASP)
- **Unbounded Consumption (`LLM10`)**: Prevents wasted tokens via `codebase-memory-mcp` and avoids `search_code` timeout hangs on giant C# files.
- **Documentation only**: No new runtime dependencies, shell commands, or network access introduced.
