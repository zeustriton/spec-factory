# Delta Spec: v1.1.0 Zero-Friction Tiers & Executable Evidence

**Change ID**: `v1-1-0-tiers-and-traceability`
**Mode**: `brownfield`
**Status**: `Ready for QA`
**Owner**: `spec-architect`

## Summary
Directly address the top two adversarial criticisms of `spec-factory`:
1. **Friction on trivial changes:** Add explicit risk tiers (`--tier trivial | standard | critical`) so docs/typo changes finish in < 1 minute without ceremony, paired with a fail-closed git-diff anti-downgrade guard so code, config, CI, or dependency changes cannot disguise themselves as `trivial`.
2. **False confidence in business logic:** Add `FR-xxx` traceability (`--strict-trace`, automatic on `tier: critical`) and an explicit caller-supplied `--verify-cmd <cmd>` check (safe tokenized `shell: false` execution, never read from untrusted markdown) plus an honest scope disclaimer on `check-gate` output.

## ADDED Requirements
- **FR-001 (Change tiers in `new-change`):** Add `--tier <trivial|standard|critical>` (default `standard`) to `new-change`.
  - `trivial`: sets `tier: trivial` and `skip_specs: true` in `delta-spec.md` and scaffolds only `delta-spec.md` + a concise `handoff.md` (no `plan.md`, `tasks.md`, or `security-checklist.md` ceremony).
  - `standard`: existing 4-file scaffold (default, 100% backwards-compatible).
  - `critical`: sets `tier: critical` in `delta-spec.md` and prints a concise reminder to include `qa-report.md`, `security-checklist.md`, and `FR-xxx` evidence references.
- **FR-002 (Tier-aware `check-gate` with anti-downgrade):** Add `--tier <trivial|standard|critical>` override (or auto-read `tier:` from `delta-spec.md` / `spec.md` frontmatter, defaulting to `standard`).
  - `trivial`: requires `spec-artifact`, `handoff.md`, `no-placeholders`, `tier-safety` (git diff check blocking code/config/CI/deps/sensitive paths), and optional `verify-cmd` / `audit`. Skips `plan.md`, `tasks.md`, `qa-report.md`, and `security-checklist.md`.
  - `standard`: existing full 12-check gate (100% backwards-compatible).
  - `critical`: full gate **plus** mandatory `traceability` (every `FR-xxx` defined in `spec.md`/`delta-spec.md` appears in `qa-report.md`, unless `skip_specs: true`) and mandatory `qa-evidence` (`qa-report.md` includes a verification evidence section/table or exit-code/test result).
- **FR-003 (Anti-downgrade guard):** For `tier: trivial`, inspect modified/staged/untracked files outside the target change directory via `spawnCrossPlatform("git", ["status", "--porcelain=v1"])` (or explicit `changedFiles` option). Reject `tier: trivial` if any path is non-doc/sensitive (code, config, lockfiles, `.github/`, `src/`, `auth`, `security`, `crypto`, `.env`).
- **FR-004 (Requirement traceability check):** Add `--strict-trace` flag on `check-gate` (also automatic on `tier: critical`). Extracts unique `FR-\d{3}` IDs from `spec.md` / `delta-spec.md` (when `skip_specs` is not `true`) and verifies each appears in `qa-report.md`.
- **FR-005 (Caller-supplied `--verify-cmd`):** Execute an explicitly passed verification command via `spawnCrossPlatform` with strict whitespace tokenization and `shell: false` (rejecting shell metacharacters `&`, `|`, `;`, `>`, `<`, `$`, `` ` ``, `\r`, `\n`, `(`, `)`, `"`, `'`). Never execute commands parsed from markdown files.
- **FR-006 (Honest business-logic disclaimer):** Emit a concise single-line reminder on `check-gate` success (text output) and `disclaimer` field (JSON output) noting that mechanical checks verify structure, scans, and recorded evidence — business correctness still requires domain/human acceptance.

## MODIFIED Requirements
- **FR-007 (Release alignment):** Bump `package.json` to `1.1.0` and update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.

## REMOVED Requirements
- None.

## Non-Goals
- Executing commands declared inside untrusted `delta-spec.md` or `qa-report.md` files (`LLM06` / `A05`).
- Changing behavior of existing `standard` changes in CI (`11/11` historical `changes/*/` remain 100% passing).
- Adding new runtime dependencies.

## Trust Boundaries & Risks
- **OWASP A05:2025 (Command Injection):** `--verify-cmd` tokenizes strictly on whitespace, rejects shell metacharacters, and invokes `spawnCrossPlatform` (`shell: false`).
- **OWASP A06:2025 / A08:2025 (Gate Downgrade Bypass):** `tier: trivial` fails closed on any non-doc/sensitive file in `git status` (including code, CI, lockfiles, `.env`, `auth`, `security`, `crypto`).
- **OWASP A10:2025 (Fail Closed):** Invalid `--tier` values or unsafe `--verify-cmd` strings fail closed with exit code `1`.
