# QA Verification Report

**Change / Feature**: `v0-6-1-adversarial-hardening`
**Reviewer Role**: `sf-verifier-qa` (independent session)
**Builder Session**: `57c470d6-1994-4d4b-a138-f55d3953add1`
**Reviewer Session**: `b39ebb2c-fbdf-47d0-b458-b69b3964bed3`
**Date**: 2026-12-28
**Verdict**: `PASS`

## Verification Evidence

| Check / Command | Expected | Actual | Status |
| :--- | :--- | :--- | :--- |
| `npm run typecheck` | Exit 0, zero TS errors | Exit 0 (`tsc -p tsconfig.json --noEmit`) | PASS |
| `npm run build` | Exit 0, clean `dist/` emit | Exit 0 (`tsc -p tsconfig.json`) | PASS |
| `npm test` | 10/10 test files, 53/53 tests pass | `10 passed (10)`, `53 passed (53)` in `3.23s` | PASS |
| `node dist/cli/index.js validate` | Schema valid, zero drift | `Validation passed: 5 roles, 2 workflows, 11 templates.` | PASS |
| `node dist/cli/index.js delegate specify --version` | Prints `specify 1.2.0` | `specify 1.2.0` (exit 0) | PASS |
| `npm audit --omit=dev` | 0 runtime vulnerabilities | `found 0 vulnerabilities` | PASS |
| `osv-scanner scan source -r .` | 0 OSV vulnerabilities | Scanned `package-lock.json` (68 packages), `No issues found` | PASS |
| `check-gate.ts` verdict anchoring | Rejects `PASS \| FAIL` and `APPROVED \| BLOCKED` | Both regexes anchored with `$` (`VERDICT_PASS_REGEX`, `VERDICT_APPROVED_REGEX`) | PASS |
| `check-gate.ts` unchecked checklist | Fails on `- [ ]` in `security-checklist.md` | `UNCHECKED_ITEM_REGEX` enforced in `security-blockers` check | PASS |
| `check-gate.ts` session independence | Fails when `Builder Session` == `Reviewer Session` | Compares normalized `BUILDER_SESSION_REGEX` vs `REVIEWER_SESSION_REGEX` | PASS |
| `writer.ts` & `validate.ts` hashing | Hashes only `extractManagedBlock(...)` | Both compute `sha256(extractManagedBlock(...) ?? ...)` | PASS |
| `managed-block.ts` replacer safety | Uses replacer callback `() => block` | `existing.replace(BLOCK_REGEX, () => block)` verified | PASS |
| `sync.ts` `withHooks` & constitution | Preserves `withHooks`, skips existing constitution | Filters out existing `.spec-factory/constitution.md`; persists `withHooks: true` and re-emits hook files | PASS |
| `README.md` badge & install docs | No `alt="Node >=20"`, no premature `npx spec-factory` install | Uses `alt="Node 20 plus"`; pre-`v1.0` note with `git clone` + `npm link` (only roadmap references `npx spec-factory` for `v1.0`) | PASS |
| `.github/workflows/ci.yml` | Matrix Node `20` & `22`, `npm audit --omit=dev` | Matrix `["20", "22"]`, runs `npm ci`, typecheck/build, `npm test`, `npm audit --omit=dev`, `validate`, `check-gate` | PASS |

## Test Quality Audit

- [x] Regression tests in `tests/integration/v061.test.ts` cover all core hardening fixes (5 tests).
- [x] `check-gate` regression test verifies unfilled template verdicts (`PASS | FAIL`, `APPROVED | BLOCKED`), unchecked `- [ ]` items, and matching `Builder Session` == `Reviewer Session` all fail.
- [x] Managed-block hashing regression test confirms user-authored rules outside markers do not cause `validate` drift.
- [x] `sync` regression test confirms `withHooks: true` and `.pre-commit-config.yaml` hash persist across `sync`, and `.semgrepignore` contains `bin/` and `.venv/`.
- [x] `upsertManagedBlock` regression test verifies `$&` and `$$100` are preserved literally.
- [x] Metadata regression test confirms `package.json` is `0.6.1`, `README.md` uses `alt="Node 20 plus"`, and `.spec-factory/templates/handoff.md` exists.
- [x] Independent reviewer confirmed zero source, core, test, or `package.json` files were modified during QA.

## Notes (Non-Blocking)

- `delta-spec.md` mentions a SHA-pinned `gitleaks` check in `.github/workflows/ci.yml`, which is not currently present in the workflow file (`ci.yml` runs Node `20`/`22` matrix + `npm audit --omit=dev` + `validate` + `check-gate`). Consider adding the `gitleaks` step or aligning `delta-spec.md` in a follow-up.
