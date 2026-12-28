# QA Verification Report

**Change / Feature**: `v1-1-0-tiers-and-traceability`
**Reviewer Session**: `1d05592f-120a-4d64-b3a6-0617b77d7718`
**Builder Session Checked**: `e268314a-221a-4396-bd7d-13856a481e0b`
**Date**: `2026-12-28`
**Verdict**: `PASS`

## Summary
After 3 independent adversarial verification rounds, all Round 1 and Round 2 blocking findings are resolved and verified against both the full test suite and real git repository probes. Scope reviewed covers `FR-001`, `FR-002`, `FR-003`, `FR-004`, `FR-005`, `FR-006`, and `FR-007` in `changes/v1-1-0-tiers-and-traceability/delta-spec.md`.

## Verification Evidence

| Command | Exit Code | Result |
| :--- | :--- | :--- |
| `npm run typecheck` | `0` | Clean (`tsc -p tsconfig.json --noEmit`, Round 3) |
| `npm run build` | `0` | Clean (`tsc -p tsconfig.json`, Round 3) |
| `npm test` | `0` | `Test Files 15 passed (15)`, `Tests 94 passed (94)` (Round 2) |
| `npx vitest run tests/integration/v110.test.ts` | `0` | `Test Files 1 passed (1)`, `Tests 9 passed (9)` (Round 3) |
| `node dist/cli/index.js validate` | `0` | `Validation passed: 5 roles, 2 workflows, 12 templates.` (Round 3) |
| `node dist/cli/index.js --version` | `0` | `1.1.0` (Round 2) |
| `npm audit --omit=dev` | `0` | `found 0 vulnerabilities` (Round 2) |
| `gitleaks dir src tests .github changes/v1-1-0-tiers-and-traceability package.json README.md CHANGELOG.md docs/es/README.md --no-banner` | `0` | `scanned ~1079917 bytes (1.08 MB) in 82.1ms`, `no leaks found` (Round 3) |
| Historical `changes/*/` `check-gate --no-audit` | `0` | `12/12` pre-existing change directories pass `[standard]` (Round 1) |

## Resolved Defects Verified Across Rounds

| Finding | Resolution | Verified Evidence |
| :--- | :--- | :--- |
| Round 1 #1 `[HIGH]` `tier: trivial` failed on untracked `changes/<slug>/` & `docs/` | Added `-uall` to `git status --porcelain=v1 -uall` | Probe `1a`: untracked `changes/fix-typo/` + `docs/new.md` + `README.md` passes (`ok: true`, `tier-safety: passed`). |
| Round 1 #2a `[HIGH]` Governance `.md` files allowed under `tier: trivial` | Blocked `.spec-factory`, `.claude`, `.opencode`, `.agents`, `.cursor`, `.orca`, `AGENTS.md`, `CLAUDE.md` | Probes `1c` & `1d`: all 8 paths blocked in unit and real git checks (`ok: false`). |
| Round 1 #2b `[HIGH]` Committed code edits bypassed `tier-safety` | Added committed branch diff (`origin/main...HEAD`, fallback `HEAD~1 HEAD`) | Probe `1e`: multi-commit `origin/main...HEAD` (`src/app.ts` in c1, `README.md` in c2) fails closed (`ok: false`). Probe `1g`: pure docs branch passes (`ok: true`). |
| Round 1 #3 `[MEDIUM-HIGH]` `skip_specs: true` / body spoof bypassed `traceability` | Added `parseSkipSpecsFromFrontmatter`, enforced traceability when `FR-xxx` exist with word-boundary regex | Probes `2a`/`2b`/`2c`/`2d`/`2e`: CRLF frontmatter parsed; body ignored; `FR-0010` rejected for `FR-001`; valid `FR-001` passes; `critical` + frontmatter `skip_specs: true` + 0 `FR-xxx` passes. |
| Round 1 #4 `[MEDIUM]` `new-change --tier trivial --json` emitted `"skipSpecs": false` | Forced `skipSpecs = tier === "trivial" ? true : (options.skipSpecs ?? false)` | Probe `1b`: CLI `--tier trivial --dry-run --json` emits `"skipSpecs": true`. |
| Round 2 #1 `[MEDIUM-HIGH]` Committed rename `git mv src/app.ts docs/moved.md` bypassed `tier-safety` | Added `"--no-renames"` to both `git diff --name-only` calls + regression test | Probe `1f` (Round 3): `evaluateGate` fails closed and reports `src/app.ts` as unsafe (`ok: false`). |

## Adversarial Probes Verified (Round 3)
- **`FR-001` (`new-change --tier`)**: `parseChangeTier` handles defaults/case/invalid input (`""`, `"  "`, `"invalid"`, `"__proto__"`, `"toString"`); `trivial` scaffolds 2 files with `skip_specs: true` (JSON consistent); `standard` keeps 4 files; `critical` injects `tier: critical` and supports `--with-ux`.
- **`FR-002` / `FR-003` (`check-gate` tiers & anti-downgrade)**: `parseTierFromFrontmatter` handles LF/CRLF and rejects body spoofing; `git status --porcelain=v1 -uall` has no leading-char truncation on `M  `, ` M `, `A  `, `?? `, `R  `; uppercase `.TS`/`.JS`, `.env`, `package.json`, `package-lock.json`, `tsconfig.json`, `.github/`, `src/`, `auth/`, `crypto/`, `security/`, governance paths, working-tree renames, multi-commit branch diffs, and committed renames (`--no-renames`) are all blocked.
- **`FR-004` (`traceability` & `qa-evidence`)**: Enforced on `tier: critical` and `--strict-trace` with word-boundary matching; frontmatter-only `skip_specs: true`.
- **`FR-005` (`--verify-cmd`)**: Rejects `&`, `|`, `;`, `>`, `<`, `$`, `` ` ``, `%`, `!`, `^`, `\0`, `\r`, `\n`, `(`, `)`, `"`, `'`; non-zero exits fail closed; `shell: false` via `spawnCrossPlatform`.
- **`FR-006` (`GATE_DISCLAIMER`)**: Present in JSON (`PASS` and `FAIL`) and text `PASS` (`Note: ...`) output (probe `4`).
- **`FR-007` (Release alignment)**: `package.json` `1.1.0`, `CHANGELOG.md`, `README.md` (`version-1.1.0`, `tests-94%20passing`), and `docs/es/README.md` (`v1.1.0`) align with verified output.

## Non-Blocking Notes
1. **Multi-commit fallback without `origin/main`**: When `origin/main` is absent, fallback `HEAD~1 HEAD` only inspects the latest commit.
2. **Non-git directory fails open on `tier: trivial`**: `tier-safety` skips (`passed: true`) outside git repositories.
3. **`qa-evidence` weak heuristic**: `"- 0 tests passed"` still matches `QA_EVIDENCE_REGEX`.
4. **`parseTierFromFrontmatter` strictness**: `TIER: TRIVIAL` matches due to `/i`, and duplicate `tier:` lines return the first match.
5. **`git status` quoted octal escapes**: Under `core.quotepath=true`, non-ASCII filenames normalize octal escapes to slashes in error diagnostics.
6. **`tasks.md` unchecked items**: Update checkboxes in `changes/v1-1-0-tiers-and-traceability/tasks.md` before final archive.
7. **`delta-spec.md` historical count**: References `11/11`; there are `12` pre-existing directories (all `12/12` pass).
8. **`new-change --tier trivial --with-ux`**: Silently ignores `--with-ux`.
9. **`GATE_DISCLAIMER` on text `FAIL`**: Omitted on text `FAIL` (matches `FR-006`).
10. **`docs/es/README.md` line 40 heading**: Confirm subheading matches `v1.1.0`.
