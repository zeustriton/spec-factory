# `codebase-memory-mcp` Usage & .NET / C# Caveats

Load this guide **on demand** (do not inline into `AGENTS.md` / `CLAUDE.md`) to keep per-turn token usage low.

## Default Rule (Token Efficiency)
- **Use `codebase-memory-mcp` first** whenever exploring an indexed repository: locate symbols, call graphs, and module boundaries before running broad `grep` scans or reading entire files.
- Fall back to targeted file reads only for the specific lines you need to edit or audit.
- Keep `AGENTS.md` / `CLAUDE.md` short and read `.spec-factory/templates/` only when relevant to the current phase.

## Known Limitations for `.NET / C#` (`*.sln`, `*.csproj`)
When working on .NET / C# repositories, **do not rely solely on `codebase-memory-mcp`**. Three documented limitations apply:

1. **No Roslyn compiler (semantic blind spots):** parsing relies on tree-sitter and lightweight resolution rather than Roslyn. Graph edges and references can be incomplete for complex **LINQ** expressions, **reflection**, `dynamic`, **source generators**, advanced attributes, and types from installed **NuGet DLLs**.
2. **Timeouts on very large C# files:** `search_code` can hit long timeouts (~120 s) when extracting context around matches in exceptionally large C# files.
3. **Memory growth & Windows process quirks:** long-running `stdio` sessions can accumulate high RAM (OOM risk), and Windows/.NET environments can hit path quirks or leave orphaned `codebase-memory-mcp.exe` processes behind.

## Recommended `.NET / C#` Fallback
- Pair `codebase-memory-mcp` with **`dotnet build` / compiler diagnostics** (or a Roslyn-native MCP server / **`csharp-ls`** LSP) before making non-trivial refactors or verifying type/API usage.
- Scan NuGet dependencies natively with **`dotnet list package --vulnerable --include-transitive`** (also run automatically by `spec-factory check-gate` in `.NET` repos when `dotnet` is on `PATH`).
- On very large C# files, use bounded targeted searches (e.g., `rg -n` scoped to the file/folder) instead of letting `search_code` time out.
- Restart idle MCP sessions periodically if memory usage climbs, and check `spec-factory doctor --profile core` on Windows for orphaned `codebase-memory-mcp.exe` PIDs (`Stop-Process -Name codebase-memory-mcp`).
