---
change_id: "v0-3-evidence-gates"
mode: brownfield
skip_specs: false
status: approved
---

# Delta Spec: Evidence-Based Gates (`spec-factory` v0.3)

## Why
Our external audit of `ley-ia-peru` (`z.ai`) proved that `check-gate` v0.2 checked **form** (files exist + `PASS`/`APPROVED` strings) rather than **evidence** — letting through a HIGH `zod` runtime vulnerability (`npm audit`), unfilled placeholder tokens in `constitution.md`, missing `FR-xxx`/`Non-Goals` in `spec.md`, and minor bugs flagged by our own QA subagents.

## Impact
- **Unfilled placeholder blocker** — `check-gate` fails closed (`exit 1`) on unfilled template tokens in checked artifacts and root `.spec-factory/constitution.md`.
- `src/cli/commands/new-change.ts` — rejects leading/trailing whitespace before trimming; prints `Conflicts detected` header when `hasConflicts === true`.
- `src/cli/index.ts` — adds `--no-audit` flag to `check-gate`.
- `core/templates/spec.md` & `core/templates/security-checklist.md` — adds `## Primary Sources` and mandatory `npm audit --omit=dev` evidence line.
- `tests/integration/check-gate.test.ts` & `tests/integration/new-change.test.ts` — regression and `--json` contract tests.

## ADDED Requirements

### Requirement: Block unfilled template placeholders
`check-gate` MUST fail (`exit 1`) if any checked artifact (or `.spec-factory/constitution.md` in the repo root) contains unfilled template placeholder tokens (e.g., bracketed fill-in, date, slug, feature-name, or reviewer-session placeholders).

### Requirement: Enforce spec contract completeness
- A `spec.md` MUST contain at least one `FR-\d{3}` requirement and a `## Non-Goals` section.
- A `delta-spec.md` MUST contain `ADDED Requirements`, `MODIFIED Requirements`, `REMOVED Requirements`, or `skip_specs: true`.

### Requirement: Run live `npm audit --omit=dev` when `package-lock.json` exists
Unless `--no-audit` is explicitly passed, `check-gate` MUST execute `npm audit --omit=dev --json` against the project root when `package-lock.json` exists, failing (`exit 1`) on any `high` or `critical` runtime vulnerability.

## MODIFIED Requirements
- `validateChangeSlug` rejects leading/trailing whitespace without silent trimming.
- `runNewChange` prints `Conflicts detected for '<slug>'` when `hasConflicts` is `true`.
- `check-gate` rejects any `Reviewer Session` starting with `<`.

## Security & Trust Boundaries (OWASP)
- **Command Execution (`A05:2025`)**: Calls `spawnSync("npm", ["audit", "--omit=dev", "--json"], ...)` with an argument array (no shell interpolation, 30s timeout).
- **Failure Mode (`A10:2025`)**: Fails closed (`exit 1`) on placeholder matches, missing spec contracts, or unresolved high/critical runtime vulnerabilities.
