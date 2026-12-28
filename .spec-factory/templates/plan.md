# Implementation Plan: <Feature / Change>

**Spec**: `<link to spec.md or delta-spec.md>` | **Date**: `<YYYY-MM-DD>`

## Technical Approach
Concise summary of **how** the spec will be implemented.

## Architecture Trade-Offs (`system-design-primer`)

| Dimension | Choice | Trade-Off / Rejected Alternative |
| :--- | :--- | :--- |
| **Simplicity / Coupling** | | |
| **Scalability / Load** | | |
| **Availability vs Consistency (CP/AP)** | | |
| **Latency / Cost** | | |
| **Security Blast Radius (`A03` / `A06`)** | | |

## Dependencies Added (`OWASP A03:2025`)
List every new package with justification (or write `None`).

## Files to Create / Modify
- `path/to/file` — purpose

## Test & Verification Strategy
- Unit / integration tests (AAA format, landing inside the same task group as the code)
- Security checks (`gitleaks` / `semgrep`)
- Performance checks (`k6`, if applicable)
