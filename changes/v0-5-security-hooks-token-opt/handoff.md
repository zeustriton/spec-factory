# Session Handoff

**Change / Feature**: `v0-5-security-hooks-token-opt`
**From Role**: `builder`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `main` (repo root)
**Status**: `Ready for QA`

## Summary of Changes
- `src/core/engines.ts` — added `semgrep-mcp` (`MCP_TOOLS`) and `pre-commit`, `osv-scanner`, `trivy` (`SECURITY_SCANNERS`).
- `src/adapters/render.ts` — added `renderSecurityHookFiles()` (`.pre-commit-config.yaml`, safe `.gitleaks.toml` without ignoring whole `tests/`, `.semgrepignore`) and tightened `renderManagedGuide()` for low per-turn token usage (<=20 lines, progressive disclosure, `codebase-memory-mcp`).
- `src/cli/commands/init.ts` & `src/cli/index.ts` — added `--with-hooks`.
- `core/templates/security-checklist.md` — added concise OWASP API Security Top 10 and AISVS checks.
- `tests/integration/v05.test.ts` — 3 AAA tests covering expanded registry, token-efficient guide length, and `--with-hooks` safety.

## Exact Next Step
In a fresh `sf-verifier-qa` session, independently run `npm run typecheck && npm run build && npm test && npm audit --omit=dev && node dist/cli/index.js doctor`, confirm **43/43 tests passing** and `0` vulnerabilities, and write `changes/v0-5-security-hooks-token-opt/qa-report.md` with your real session ID and verdict `PASS` or `FAIL`.
