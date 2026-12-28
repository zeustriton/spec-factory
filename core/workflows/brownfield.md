---
id: brownfield
name: Brownfield Delta-Spec Workflow
mode: brownfield
description: Lightweight OpenSpec-inspired workflow for evolving existing repositories using ADDED / MODIFIED / REMOVED delta specs and safe archiving.
supports_fast_lane: true
supports_skip_specs: true
security_baseline:
  - OWASP Top 10:2025
  - OWASP LLM Top 10 v2.0 (when AI/LLM/MCP present)
  - OWASP ASVS v5.0
steps:
  - id: propose-delta
    type: role
    role: spec-architect
    summary: "Explore existing code and write changes/<id>/delta-spec.md (ADDED / MODIFIED / REMOVED) or set skip_specs: true for pure refactors/docs."
    artifacts:
      - changes/<id>/delta-spec.md

  - id: review-delta
    type: gate
    message: Verify delta scope, backwards compatibility, and trust boundaries before design.
    options: [approve, reject]
    on_reject: return_to_spec

  - id: design-delta
    type: role
    role: system-architect
    summary: Create minimal changes/<id>/plan.md (trade-offs) and changes/<id>/tasks.md (with tests per group).
    artifacts:
      - changes/<id>/plan.md
      - changes/<id>/tasks.md

  - id: build
    type: role
    role: builder
    summary: Implement scoped delta tasks in branch or isolated git worktree; write changes/<id>/handoff.md.
    artifacts:
      - source changes
      - automated tests
      - changes/<id>/handoff.md

  - id: verify
    type: role
    role: verifier-qa
    requires_fresh_session: true
    summary: Independently verify delta WHEN/THEN scenarios, regression tests, and emit PASS/FAIL in qa-report.md.
    artifacts:
      - changes/<id>/qa-report.md

  - id: qa-gate
    type: gate
    message: Independent verifier-qa verdict must be PASS before security check and archive.
    options: [approve, reject]
    on_reject: return_to_build
    checklist: qa-report.md

  - id: security-and-archive
    type: role
    role: security-release
    requires_fresh_session: true
    summary: Verify OWASP security checklist, shift-left scans (gitleaks/semgrep), and merge delta spec into living specs on approval.
    artifacts:
      - changes/<id>/security-checklist.md

  - id: release-gate
    type: gate
    message: Confirm zero blocking security findings and archive delta spec before merging PR.
    options: [approve, reject]
    on_reject: return_to_build
    checklist: security-checklist.md
---

# Brownfield Delta-Spec Workflow

Use this workflow when evolving an existing codebase. Instead of rewriting full documentation every time, each change lives under `changes/<change-id>/` and records only what is **ADDED**, **MODIFIED**, or **REMOVED**.

## Fast Lane & `skip_specs: true`
- **Fast Lane**: Small bug fixes or minor edits can combine `propose-delta` + `design-delta` into one concise brief inside `changes/<id>/`.
- **`skip_specs: true`**: For pure refactors, formatting, tooling, or documentation updates where external behavior does not change, set `skip_specs: true` in the change header instead of inventing fake requirements.
- **Archive**: Once `release-gate` is approved, merge `ADDED`/`MODIFIED`/`REMOVED` deltas into living `specs/` and move the folder to `changes/archive/`.
