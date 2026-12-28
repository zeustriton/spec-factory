---
change_id: "new-change-command"
mode: brownfield
skip_specs: false
status: approved
---

# Delta Spec: `spec-factory new-change <slug>` Command

## Why
Brownfield developers currently have to manually create `changes/<slug>/` and copy templates from `.spec-factory/templates/`. Adding `spec-factory new-change <slug>` makes starting a tracked delta change instant and consistent.

## Impact
- Adds `src/cli/commands/new-change.ts`
- Wires `new-change` into `src/cli/index.ts`
- Adds integration tests in `tests/integration/new-change.test.ts`

## ADDED Requirements

### Requirement: Scaffold a brownfield change directory from bundled templates
`spec-factory new-change <slug>` MUST create `changes/<slug>/` containing:
- `delta-spec.md` (with `change_id` set to `<slug>`, and `skip_specs: true` when `--skip-specs` is passed)
- `plan.md`
- `tasks.md`
- `handoff.md`

#### Scenario: Happy path
- **WHEN** a user runs `spec-factory new-change user-auth-refresh`
- **THEN** the command creates those 4 files under `changes/user-auth-refresh/` and exits `0`.

#### Scenario: Dry run & JSON output
- **WHEN** a user passes `--dry-run --json`
- **THEN** zero files are created and structured JSON describing planned files is printed to stdout.

#### Scenario: Skip specs opt-out
- **WHEN** a user passes `--skip-specs`
- **THEN** generated `delta-spec.md` sets `skip_specs: true` in its YAML frontmatter.

#### Scenario: Existing change protection
- **WHEN** `changes/<slug>/` already contains any of those files and `--force` is not passed
- **THEN** existing files are NOT overwritten and the command exits `2` (`conflict`).

#### Scenario: Invalid or unsafe slug (Security)
- **WHEN** `<slug>` contains uppercase/spaces/dots/slashes, starts with `-`, or attempts path traversal (e.g., `../evil`, `foo/bar`, `../../etc`)
- **THEN** the command rejects it immediately with a clear error message and exits `1` without writing any files.

## Security & Trust Boundaries (OWASP)
- **Untrusted Input (`A05:2025` / `A01:2025`)**: `<slug>` comes directly from CLI input and is used in filesystem paths. Enforce strict allowlist regex `/^[a-z0-9][a-z0-9-]{0,63}$/` **and** reuse `applyPlannedFiles` safe-root containment check.
- **Failure Mode (`A10:2025`)**: Fail closed with exit code `1` on invalid slugs or missing templates. Zero partial directory creation on invalid slug.
