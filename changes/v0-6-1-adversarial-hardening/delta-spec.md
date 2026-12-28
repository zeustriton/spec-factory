---
change_id: "v0-6-1-adversarial-hardening"
mode: brownfield
skip_specs: false
status: approved
---

# Delta Spec: v0.6.1 Adversarial Audit Hardening & Green CI

## Why
An adversarial end-user audit of `v0.6.0` plus a live GitHub check uncovered real defects:
1. Broken `Node >=20` HTML badge in `README.md` (unescaped `>`).
2. Red GitHub Actions CI (`Drift detected: .spec-factory/templates/handoff.md (missing)` because `.spec-factory/templates/handoff.md` was untracked).
3. `README.md` instructed users to run `npx spec-factory` before npm publication.
4. `check-gate.ts` matched unfilled template verdict lines (`PASS | FAIL`, `APPROVED | BLOCKED`) and compared `Reviewer Session` against `From Role` instead of a `Builder Session`.
5. `writer.ts` / `validate.ts` hashed the entire `AGENTS.md` / `CLAUDE.md` file instead of only the managed block.
6. `sync.ts` dropped `--with-hooks` files from `manifest.json`.
7. `delegate` swallowed `--version` without `--` separator.
8. `managed-block.ts` used `replace(BLOCK_REGEX, block)` without a replacer callback (`$` hazard).
9. `.semgrepignore` lacked `.NET` (`bin/`, `obj/`) and Python (`__pycache__/`, `.venv/`).

## Impact
- `src/cli/commands/check-gate.ts` — strict end-of-line verdict matching (rejects `| FAIL` / `| BLOCKED`), checks for unchecked `- [ ]` in `security-checklist.md`, checks `Builder Session` vs `Reviewer Session` when present, expands placeholder detection.
- `core/templates/handoff.md` — adds `**Builder Session**:` field.
- `src/fs/managed-block.ts` — uses `() => block` in `replace()`.
- `src/fs/fingerprint.ts`, `src/cli/commands/init.ts`, `src/cli/commands/sync.ts` — persists `withHooks?: boolean` in `manifest.json` so `sync` preserves security hook files.
- `src/fs/writer.ts`, `src/cli/commands/validate.ts` — hashes only `extractManagedBlock(...)` for `AGENTS.md` / `CLAUDE.md` so users can safely add custom rules outside the managed block.
- `src/cli/index.ts` — enables `enablePositionalOptions()` + `passThroughOptions()` on `delegate`, and updates `--no-audit` help text.
- `src/adapters/render.ts` — adds `bin/`, `obj/`, `__pycache__/`, `.venv/` to `.semgrepignore`.
- `README.md`, `docs/es/README.md`, `package.json`, `CHANGELOG.md` — bumps to `0.6.1`, fixes `Node 20+` badge, replaces `npx spec-factory` with git/local install instructions until npm `v1.0`.
- `.github/workflows/ci.yml` — matrix Node `20` & `22` + SHA-pinned `gitleaks` check; commits `.spec-factory/templates/handoff.md`.
- `tests/integration/v061.test.ts` — AAA regression tests for every fix.

## ADDED Requirements
- `manifest.json` stores optional `withHooks?: boolean` and `sync` regenerates hook files when enabled.
- `check-gate` fails on unfilled template verdicts (`PASS | FAIL`, `APPROVED | BLOCKED`), unchecked `- [ ]` checklist items, and matching `Builder Session` == `Reviewer Session`.
- `ci.yml` runs on Node `20` and `22` and runs `npm audit --omit=dev`.

## MODIFIED Requirements
- `writer.ts` and `validate.ts` hash only the managed block inside `AGENTS.md` / `CLAUDE.md`.
- `delegate` forwards flags (`--version`, `--help`) directly via `passThroughOptions()`.
- `README.md` uses safe badge `alt="Node 20+"` and honest pre-npm install commands.

## Security & Trust Boundaries (OWASP)
- **Supply Chain (`A03:2025`)**: Removes premature `npx spec-factory` instruction; runs `npm audit --omit=dev` in CI (and `gitleaks git --staged` locally before push).
- **Gate Integrity (`A06:2025`)**: Prevents empty templates and same-session self-approval from passing `check-gate`.
- **No silent overwrites**: Managed-block hashing protects user-authored rules outside markers.
