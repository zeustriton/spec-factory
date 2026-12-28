# Session Handoff

**Change / Feature**: `v0-6-dotnet-detect-multistack-gate`
**From Role**: `builder`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `main` (repo root)
**Status**: `Ready for QA`

## Summary of Changes
- `src/adapters/render.ts` — added bounded `detectDotnetProject(targetDir, maxDepth = 2)` (`*.sln`, `*.slnx`, `*.csproj`) and optional `{ isDotnet?: boolean }` on `renderManagedGuide()`. Non-.NET repos stay at 10 lines (0 extra tokens); `.NET` repos get the 3 concise inline caveats + fallback.
- `src/adapters/{claude,codex,opencode,orca,cursor}.ts` — pass `{ isDotnet: detectDotnetProject(targetDir) }`.
- `src/cli/commands/check-gate.ts` — relaxed `REVIEWER_SESSION_REGEX` to accept both `**Reviewer Session**:` and `**Reviewer Session ID**:`; added `runOsvScannerCheck()` (uses `shell: false`, 30s timeout, skips cleanly when `osv-scanner` is absent).
- `package.json` — bumped version `0.1.0` → `0.6.0`.
- `CHANGELOG.md`, `README.md`, `docs/es/README.md` — aligned public docs, CLI reference, badges, and roadmap (`v0.1`–`v0.6`).
- `tests/integration/v06.test.ts` — 4 AAA tests covering `.NET` detection, inline vs zero-bloat guide rendering, `Reviewer Session ID`, and `package.json` version `0.6.0`.

## Exact Next Step
In a fresh `sf-verifier-qa` session, independently run `npm run typecheck && npm run build && npm test && npm audit --omit=dev && node dist/cli/index.js --version`, confirm **9/9 test files, 48/48 tests passing**, `0` vulnerabilities, and version `0.6.0`, verify `README.md` badge matches the real test count, and write `changes/v0-6-dotnet-detect-multistack-gate/qa-report.md` with your real session ID and verdict `PASS` or `FAIL`.
