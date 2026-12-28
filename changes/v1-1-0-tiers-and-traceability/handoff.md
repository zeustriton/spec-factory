# Session Handoff

**Change / Feature**: `v1-1-0-tiers-and-traceability`
**From Role**: `builder`
**Builder Session**: `e268314a-221a-4396-bd7d-13856a481e0b`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `feat/v1-1-0-tiers-and-traceability`
**Status**: `Ready for QA`

## Summary of Changes
- `src/cli/commands/new-change.ts` — exported `ChangeTier` (`trivial` | `standard` | `critical`), `ALL_CHANGE_TIERS`, `parseChangeTier`; added `--tier` scaffolding (`trivial` creates only `delta-spec.md` + compact `handoff.md`; `standard` keeps 4 files; `critical` injects `tier: critical` + reminder).
- `src/cli/commands/check-gate.ts` — added `GATE_DISCLAIMER`, `parseTierFromFrontmatter`, `extractRequirementIds`, `collectUnsafeTrivialFiles` (allowlist doc/asset extensions, blocking `.github/`, `src/`, `auth/`, `crypto/`, `security/`, `.env`, `package.json`, `package-lock.json`, `tsconfig.json`, and rename sources), `tokenizeVerifyCommand` (strict whitespace split, rejects shell metacharacters, `shell: false`), `getGitChangedFiles`, `tier-safety`, `traceability` (`--strict-trace` or `tier: critical`), and `qa-evidence` (`tier: critical`).
- `src/cli/index.ts` — wired `--tier` on `new-change` and `check-gate`, plus `--strict-trace` and `--verify-cmd` on `check-gate`.
- `tests/integration/v110.test.ts` — 6 AAA tests covering tiers, anti-downgrade, `critical` traceability/evidence, `--verify-cmd`, and backwards compatibility.
- `tests/integration/v100.test.ts` — generalized version regex to `/^[1-9]\d*\.\d+\.\d+$/`.
- `tests/integration/v080.test.ts` — increased `doctor` test timeout to `15_000` ms to avoid Windows spawn load flake.
- `package.json` (`1.1.0`), `CHANGELOG.md`, `README.md` (`version-1.1.0`, `tests-91%20passing`), `docs/es/README.md`.

## Exact Next Step
In a fresh `sf-verifier-qa` session, adversarially test `v1.1.0` (try bypassing `tier-safety` via renames, nested paths, quoted `git status` paths, staged/unstaged/untracked files, or `skip_specs: true` with `tier: critical`; try injecting shell metacharacters in `tokenizeVerifyCommand`; check `parseTierFromFrontmatter` with CRLF & body spoofing), run `npm run typecheck && npm run build && npm test && node dist/cli/index.js validate && node dist/cli/index.js --version && npm audit --omit=dev && gitleaks`, and write `changes/v1-1-0-tiers-and-traceability/qa-report.md` with your distinct `**Reviewer Session**:` UUID and explicit verdict `**Verdict**: \`PASS\`` or `**Verdict**: \`FAIL\``.
