# Implementation Plan: Upstream SDD Engine Orchestrator (v0.4)

**Spec**: [`delta-spec.md`](./delta-spec.md) | **Date**: 2026-12-28

## Technical Approach
Pure Node.js built-ins (`node:child_process`, zero new npm dependencies):
1. `src/core/engines.ts` — single source of truth for upstream SDD engines and security/perf scanners.
2. `src/cli/commands/doctor.ts` — grouped status table + install hints for missing tools.
3. `src/cli/commands/bootstrap.ts` — prerequisite audit + safe install plan (`--apply` required to execute).
4. `src/cli/commands/delegate.ts` — allowlisted argument-array invocation of `specify`, `openspec`, or `bmad-method`.

## Architecture Trade-Offs
- **Allowlisted delegation vs raw shell wrapper**: Prevents `A05:2025` command injection while exposing the full native CLI power of `specify`, `openspec`, and `bmad-method`.
- **Safe preview default in `bootstrap`**: Honors `OWASP LLM06` (no surprise global installs).
