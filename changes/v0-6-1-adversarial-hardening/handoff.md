# Session Handoff

**Change / Feature**: `v0-6-1-adversarial-hardening`
**From Role**: `builder`
**Builder Session**: `57c470d6-1994-4d4b-a138-f55d3953add1`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `main` (repo root)
**Status**: `Ready for QA`

## Summary of Changes
- `src/cli/commands/check-gate.ts` — anchored `PASS`/`APPROVED` verdicts to end-of-line, added unchecked `- [ ]` failure in `security-checklist.md`, added `Builder Session` vs `Reviewer Session` check, expanded placeholder list.
- `core/templates/handoff.md` — added `**Builder Session**:` field.
- `src/fs/managed-block.ts` — replaced `existing.replace(BLOCK_REGEX, block)` with `() => block`.
- `src/fs/writer.ts` & `src/cli/commands/validate.ts` — hash only `extractManagedBlock(...)` for `AGENTS.md` / `CLAUDE.md`.
- `src/fs/fingerprint.ts`, `src/cli/commands/init.ts`, `src/cli/commands/sync.ts` — persist `withHooks?: boolean` in `manifest.json` across `sync`.
- `src/cli/index.ts` — enabled `enablePositionalOptions()` + `passThroughOptions()` on `delegate`, clarified `--no-audit` help.
- `src/adapters/render.ts` — added `bin/`, `obj/`, `__pycache__/`, `.venv/` to `.semgrepignore`.
- `README.md`, `docs/es/README.md`, `CHANGELOG.md`, `package.json` (`0.6.1`), `.github/workflows/ci.yml` (Node `20` & `22`).
- `tests/integration/v061.test.ts` — 5 AAA regression tests covering all key fixes.

## Exact Next Step
In a fresh `sf-verifier-qa` session, independently run `npm run typecheck && npm run build && npm test && node dist/cli/index.js validate && node dist/cli/index.js delegate specify --version && npm audit --omit=dev && osv-scanner scan source -r .`, verify **10/10 test files, 53/53 tests passing**, `delegate specify --version` prints `specify 1.2.0`, `0` vulnerabilities, and write `changes/v0-6-1-adversarial-hardening/qa-report.md` with `**Reviewer Session**: <your real session ID>` and verdict `PASS` or `FAIL`.
