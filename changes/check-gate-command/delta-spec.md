---
change_id: "check-gate-command"
mode: brownfield
skip_specs: false
status: approved
---

# Delta Spec: `spec-factory check-gate <path>` Command

## Why
Markdown instructions in `AGENTS.md` and `SKILL.md` are advisory — an AI agent optimizing for speed can skip `plan.md`, `tasks.md`, independent QA, or the OWASP security checklist. `check-gate` replaces trust with **mechanical enforcement** suitable for local checks, git hooks, and CI.

## Impact
- Adds `src/cli/commands/check-gate.ts`
- Wires `check-gate <path>` into `src/cli/index.ts`
- Adds `.github/workflows/ci.yml` (least-privilege `permissions: contents: read`, running tests, `validate`, and `check-gate`)
- Adds integration tests in `tests/integration/check-gate.test.ts`

## ADDED Requirements

### Requirement: Mechanically enforce required artifacts and independent review verdicts
`spec-factory check-gate <path>` MUST verify a spec/change directory contains:
1. `spec.md` OR `delta-spec.md` (unless `delta-spec.md` sets `skip_specs: true` — file still required)
2. `plan.md`
3. `tasks.md`
4. `handoff.md`
5. `qa-report.md` with explicit **`PASS`** verdict (regex matching ``**Verdict**: `PASS` `` or `Verdict: PASS`) and a non-empty `Reviewer Session` that does **not** match `builder` session identity
6. `security-checklist.md` with explicit **`APPROVED`** verdict and **zero** blocking markers (`[!]`)

#### Scenario: Complete verified change passes
- **WHEN** all required files exist, `qa-report.md` is `PASS` with distinct `Reviewer Session`, and `security-checklist.md` is `APPROVED` with zero `[!]`
- **THEN** `check-gate` exits with code `0` (and outputs structured JSON when `--json` is passed).

#### Scenario: Missing artifact fails closed
- **WHEN** any required file is missing
- **THEN** `check-gate` exits with code `1` listing every missing file.

#### Scenario: Failed QA verdict or same session fails closed
- **WHEN** `qa-report.md` has `FAIL`, missing verdict, or `Reviewer Session` matching `builder` / `same` / empty
- **THEN** `check-gate` exits with code `1` with an explicit reason.

#### Scenario: Blocking security finding fails closed
- **WHEN** `security-checklist.md` is missing `APPROVED` or contains any `[!]` blocking item
- **THEN** `check-gate` exits with code `1` with an explicit security-gate failure.

#### Scenario: Non-existent target directory fails closed
- **WHEN** `<path>` does not exist or is not a directory
- **THEN** `check-gate` exits with code `1`.

## Security & Trust Boundaries (OWASP)
- **Untrusted Input (`A01:2025` / `A05:2025`)**: `<path>` is resolved safely with `path.resolve()`; reads only fixed known filenames inside that directory (no globbing, no shell execution).
- **Failure Mode (`A10:2025`)**: Fails closed (`exit 1`) on any missing file, unreadable file, invalid verdict, or blocking finding.
