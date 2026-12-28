# Session Handoff

**Change / Feature**: `v0-5-1-cbm-dotnet-guidance`
**From Role**: `builder`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `main` (repo root)
**Status**: `Ready for QA`

## Summary of Changes
- `core/templates/codebase-memory-guide.md` — new on-demand guide covering default `codebase-memory-mcp` token-efficiency usage, the 3 documented `.NET / C#` limitations (no Roslyn semantic resolution, `search_code` timeouts on giant C# files, memory growth / Windows orphaned processes), and the `dotnet build` / Roslyn fallback.
- `src/adapters/render.ts` — keeps `renderManagedGuide()` at 10 lines (`<= 20`) while pointing `.NET` users to `codebase-memory-guide.md`.
- `core/roles/builder.md` & `core/roles/spec-architect.md` — one-line reminder to query `codebase-memory-mcp` before broad greps or full-file reads (and check `codebase-memory-guide.md` in `.NET / C#`).
- `tests/integration/v05.test.ts` — adds AAA test verifying `init` scaffolds `.spec-factory/templates/codebase-memory-guide.md` with all 3 `.NET / C#` caveats and fallback.

## Exact Next Step
In a fresh `sf-verifier-qa` session, independently run `npm run typecheck && npm run build && npm test && npm audit --omit=dev`, confirm **44/44 tests passing** and `0` vulnerabilities, inspect `core/templates/codebase-memory-guide.md` and `src/adapters/render.ts`, and write `changes/v0-5-1-cbm-dotnet-guidance/qa-report.md` with your real session ID and verdict `PASS` or `FAIL`.
