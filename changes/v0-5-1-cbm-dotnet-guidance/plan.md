# Plan: v0.5.1 `codebase-memory-mcp` & .NET / C# Guidance

1. Add `core/templates/codebase-memory-guide.md` (automatically copied by `renderSharedCoreFiles()` to `.spec-factory/templates/codebase-memory-guide.md`).
2. Keep `renderManagedGuide()` in `src/adapters/render.ts` at 10 lines while adding the `.NET` pointer to `codebase-memory-guide.md`.
3. Add one concise `codebase-memory-mcp` line to `core/roles/builder.md` and `core/roles/spec-architect.md`.
4. Extend `tests/integration/v05.test.ts` with a focused AAA test verifying the scaffolded guide and compact managed block.
5. Verify with `typecheck`, `build`, `test`, `npm audit --omit=dev`, fresh `sf-verifier-qa`, `security-checklist.md`, `check-gate`, `gitleaks`, and push to `origin main`.
