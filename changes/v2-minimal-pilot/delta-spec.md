---
id: v2-minimal-pilot
tier: standard
status: draft
---

# Delta Spec: v2 Minimal Adoption Pilot (Side-by-Side)

**Change ID**: `v2-minimal-pilot`
**Branch**: `experiment/v2-minimal`
**Status**: `Draft` (pilot — `main` and `v1.2.0` untouched)

## Summary
Additive prototype to validate the `v2.0` simplification plan (`0 repo noise`, 1-file spec, executable diff+test verification, reusable GitHub Action) **before deleting any `v1.2.0` code**.

## ADDED Requirements
- **FR-001 (`v2 init --local`):** Creates only 1 concise guide file (`AGENTS.md`, `CLAUDE.md`, or `.cursor/rules/spec-factory.mdc` ≤ 12 lines, + 3 lines if `.NET` detected) and `.specs/`. With `--local`, appends paths idempotently to `.git/info/exclude` for 0 git noise.
- **FR-002 (`v2 new <slug>`):** Creates a single `.specs/<slug>.md` file (validates slug strictly, rejects path traversal; `--trivial` creates compact docs-only checklist).
- **FR-003 (`v2 verify`):** Reads real `git diff` (`status --porcelain=v1 -uall` + `diff --name-only --no-renames`), requires tests or passing `--cmd` (`shell: false`, no metacharacters) when logic source files change, runs native stack scans only (`npm audit`, `dotnet-vuln`), and emits optional `--pr-summary` Markdown.
- **FR-004 (Reusable GitHub Action):** Adds `.github/actions/verify/action.yml` running `v2 verify` and writing the summary to `$GITHUB_STEP_SUMMARY`.

## Non-Goals
- Deleting any `v1.2.0` command during the pilot.
- Publishing `v2.0` to npm before the 10–14 day dogfooding experiment passes.
