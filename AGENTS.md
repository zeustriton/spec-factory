<!-- spec-factory:start -->
## Spec Factory (Token-Efficient, Security-First)

Mode: `brownfield` | Workflows: `sf-brownfield` | Roles: `sf-builder`, `sf-security-release`, `sf-spec-architect`, `sf-system-architect`, `sf-verifier-qa`

### Non-Negotiable Rules
- **Plan before build:** `specs/<id>/` (greenfield) or `changes/<id>/` (brownfield / `skip_specs: true`).
- **Author != Reviewer:** `sf-builder` hands off via `handoff.md` to a **fresh `sf-verifier-qa` session**.
- **Evidence gate:** run `spec-factory check-gate <dir>` (enforces contracts, no placeholders, QA `PASS`, `APPROVED`, `npm audit` / `osv-scanner`).
- **Security-First:** OWASP Top 10:2025 + LLM v2.0 + ASVS v5.0; scan changed files with `gitleaks` / `semgrep`.
- **Save tokens:** use `codebase-memory-mcp` before broad greps/full reads; load `.spec-factory/templates/` on demand.
<!-- spec-factory:end -->
