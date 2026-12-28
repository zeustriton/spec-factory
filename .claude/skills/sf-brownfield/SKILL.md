---
name: sf-brownfield
description: "Lightweight OpenSpec-inspired workflow for evolving existing repositories using ADDED / MODIFIED / REMOVED delta specs and safe archiving."
---

# Brownfield Delta-Spec Workflow

Use this workflow when evolving an existing codebase. Instead of rewriting full documentation every time, each change lives under `changes/<change-id>/` and records only what is **ADDED**, **MODIFIED**, or **REMOVED**.

## Fast Lane & `skip_specs: true`
- **Fast Lane**: Small bug fixes or minor edits can combine `propose-delta` + `design-delta` into one concise brief inside `changes/<id>/`.
- **`skip_specs: true`**: For pure refactors, formatting, tooling, or documentation updates where external behavior does not change, set `skip_specs: true` in the change header instead of inventing fake requirements.
- **Archive**: Once `release-gate` is approved, merge `ADDED`/`MODIFIED`/`REMOVED` deltas into living `specs/` and move the folder to `changes/archive/`.

## Security Baseline
- OWASP Top 10:2025
- OWASP LLM Top 10 v2.0 (when AI/LLM/MCP present)
- OWASP ASVS v5.0

## Execution Steps
1. **`spec-architect`** (`propose-delta`): Explore existing code and write changes/<id>/delta-spec.md (ADDED / MODIFIED / REMOVED) or set skip_specs: true for pure refactors/docs.
2. **[GATE: `review-delta`]** Verify delta scope, backwards compatibility, and trust boundaries before design. — options: `approve | reject`, on reject: `return_to_spec`
3. **`system-architect`** (`design-delta`): Create minimal changes/<id>/plan.md (trade-offs) and changes/<id>/tasks.md (with tests per group).
4. **`builder`** (`build`): Implement scoped delta tasks in branch or isolated git worktree; write changes/<id>/handoff.md.
5. **`verifier-qa`** (`verify`) *(requires fresh session)*: Independently verify delta WHEN/THEN scenarios, regression tests, and emit PASS/FAIL in qa-report.md.
6. **[GATE: `qa-gate`]** Independent verifier-qa verdict must be PASS before security check and archive. — options: `approve | reject`, on reject: `return_to_build` (checklist: `qa-report.md`)
7. **`security-release`** (`security-and-archive`) *(requires fresh session)*: Verify OWASP security checklist, shift-left scans (gitleaks/semgrep), and merge delta spec into living specs on approval.
8. **[GATE: `release-gate`]** Confirm zero blocking security findings and archive delta spec before merging PR. — options: `approve | reject`, on reject: `return_to_build` (checklist: `security-checklist.md`)
