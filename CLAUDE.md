<!-- spec-factory:start -->
## Spec Factory (Hybrid, Security-First AI Software Factory)

Mode: `brownfield` | Baseline: **OWASP Top 10:2025 + LLM Top 10 v2.0 + ASVS v5.0**

### Non-Negotiable Rules
- **Plan before build**: Use `specs/<id>/` (greenfield) or `changes/<id>/` delta specs (brownfield, or `skip_specs: true` for pure refactors/docs).
- **Author != Reviewer**: `sf-builder` MUST hand off via `handoff.md` to a **fresh `sf-verifier-qa` session** before `sf-security-release` can approve.
- **Security-First**: Define trust boundaries upfront, fail closed (`A10:2025`), never hardcode secrets (`gitleaks`), and run `semgrep` / OWASP checklist before release.

### Core Roles
- **`sf-builder`** (`build`): Implements scoped tasks cleanly with strict error handling, secure defaults, and independent AAA unit tests.
- **`sf-security-release`** (`release`): Executes the OWASP Security-First release gate, checks supply-chain and performance thresholds, archives delta specs, and prepares PR/release notes.
- **`sf-spec-architect`** (`specify`): Turns an idea, issue, or change request into an unambiguous Spec (greenfield) or Delta Spec (brownfield) with security trust boundaries.
- **`sf-system-architect`** (`design`): Designs the technical plan, architecture trade-offs, minimal ADRs, and independent task slices before implementation.
- **`sf-verifier-qa`** (`verify`): Independently reviews diffs, executes tests/checks, validates acceptance scenarios, and emits an objective PASS or FAIL verdict.

### Active Workflows
- **Brownfield Delta-Spec Workflow** (`sf-brownfield`): Lightweight OpenSpec-inspired workflow for evolving existing repositories using ADDED / MODIFIED / REMOVED delta specs and safe archiving.

### Templates
Located under `.spec-factory/templates/` (including `security-checklist.md`, `qa-report.md`, `handoff.md`, `adr.md`, and `perf-thresholds.md`).
<!-- spec-factory:end -->
