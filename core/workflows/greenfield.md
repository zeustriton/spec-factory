---
id: greenfield
name: Greenfield Full-Spec Workflow
mode: greenfield
description: Structured Spec Kit-inspired workflow for new projects and major capabilities with Security-First and independent QA gates.
supports_fast_lane: true
supports_skip_specs: false
security_baseline:
  - OWASP Top 10:2025
  - OWASP LLM Top 10 v2.0 (when AI/LLM/MCP present)
  - OWASP ASVS v5.0
steps:
  - id: specify
    type: role
    role: spec-architect
    summary: Draft constitution.md (if new repo) and specs/<id>/spec.md with WHEN/THEN scenarios and trust boundaries.
    artifacts:
      - .spec-factory/constitution.md
      - specs/<id>/spec.md

  - id: review-spec
    type: gate
    message: Confirm spec clarity, acceptance scenarios, and Security & Trust Boundaries before design.
    options: [approve, reject]
    on_reject: return_to_spec

  - id: design
    type: role
    role: system-architect
    summary: Produce plan.md (with trade-offs table), minimal adr.md if needed, and tasks.md with per-group tests.
    artifacts:
      - specs/<id>/plan.md
      - specs/<id>/tasks.md

  - id: review-plan
    type: gate
    message: Confirm architecture trade-offs, dependencies (A03:2025), and task slices before coding.
    options: [approve, reject]
    on_reject: abort

  - id: build
    type: role
    role: builder
    summary: Implement tasks cleanly with secure defaults and AAA tests; write handoff.md.
    artifacts:
      - source changes
      - automated tests
      - handoff.md

  - id: verify
    type: role
    role: verifier-qa
    requires_fresh_session: true
    summary: Independently re-run checks, verify WHEN/THEN scenarios, and write qa-report.md.
    artifacts:
      - qa-report.md

  - id: qa-gate
    type: gate
    message: Independent verifier-qa verdict must be PASS before security/release review.
    options: [approve, reject]
    on_reject: return_to_build
    checklist: qa-report.md

  - id: release
    type: role
    role: security-release
    requires_fresh_session: true
    summary: Run OWASP Top 10:2025 + LLM Top 10 v2.0 + ASVS v5.0 checklist and prepare PR/release.
    artifacts:
      - security-checklist.md

  - id: security-gate
    type: gate
    message: Confirm zero blocking OWASP/secret/SAST findings before final merge or publish.
    options: [approve, reject]
    on_reject: return_to_build
    checklist: security-checklist.md
---

# Greenfield Full-Spec Workflow

Use this workflow when starting a new repository or building a major standalone capability.

## Fast Lane
For tiny prototypes or isolated spikes, you may collapse `design` into a single 1-page `plan.md`, but **never skip** the independent `verifier-qa` check or the `security-release` secret/OWASP gate before publishing.
