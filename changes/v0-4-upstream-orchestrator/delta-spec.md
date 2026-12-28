---
change_id: "v0-4-upstream-orchestrator"
mode: brownfield
skip_specs: false
status: approved
---

# Delta Spec: Upstream SDD Engine Orchestrator (`spec-factory` v0.4)

## Why
Users rightly asked whether `spec-factory` is merely a small imitation of **Spec Kit (`specify`)**, **OpenSpec (`openspec`)**, and **BMAD-METHOD (`bmad-method`)** or actually leverages them. Rather than duplicating their ecosystems, `spec-factory` v0.4 becomes a **true orchestrator and governance layer** that detects, helps install, and safely delegates to the real upstream CLIs while enforcing OWASP security and `check-gate` discipline across all of them.

## Impact
- Adds `src/core/engines.ts` — declarative registry of upstream SDD engines (`specify`, `openspec`, `bmad-method`), MCP codebase intelligence (`codebase-memory-mcp`), and security/perf scanners (`gitleaks`, `semgrep`, `k6`).
- Upgrades `src/cli/commands/doctor.ts` — groups checks into *Upstream SDD Engines*, *AI Coding Harnesses*, and *Security & Perf Scanners*, printing official install commands for missing engines.
- Adds `src/cli/commands/bootstrap.ts` — checks required upstream engines, outputs guided install commands (default safe preview mode, `--json`), and runs installs only when explicit `--apply` is passed.
- Adds `src/cli/commands/delegate.ts` — invokes the real upstream CLI (`specify`, `openspec`, or `bmad-method`) safely via argument-array `spawnSync` (zero shell interpolation), failing closed with install instructions if missing.
- Wires `bootstrap` and `delegate` into `src/cli/index.ts`.
- Adds tests in `tests/integration/orchestrator.test.ts`.

## ADDED Requirements

### Requirement: Declarative upstream engine registry
`src/core/engines.ts` MUST define `id`, `displayName`, `command`, `versionArgs`, `installCommand`, `purpose`, and `required` for `specify`, `openspec`, and `bmad-method`, plus security/perf scanners (`gitleaks`, `semgrep`, `k6`).

### Requirement: Guided prerequisite check & safe `bootstrap`
- `spec-factory doctor` MUST report all 3 groups and include official install instructions for missing upstream engines.
- `spec-factory bootstrap` MUST default to a non-destructive report/plan (exit `0` when all required engines exist, exit `2` when missing) and MUST NOT run any installer unless `--apply` is explicitly supplied.

### Requirement: Safe delegation to real upstream CLIs
`spec-factory delegate <engine> [args...]` MUST validate `<engine>` against the allowlist (`specify`, `openspec`, `bmad-method`), verify the binary is available, and invoke it via argument-array `spawnSync` with inherited stdio (zero shell interpolation). If missing, it MUST exit `1` and print the official install command.

## Security & Trust Boundaries (OWASP)
- **Command Injection (`A05:2025`)**: Strict allowlist of engine IDs; `spawnSync(command, args)` without `shell: true`.
- **Excessive Agency (`LLM06`)**: `bootstrap` never installs global software silently; requires explicit `--apply`.
- **Failure Mode (`A10:2025`)**: Missing engine or unknown engine ID fails closed with exit `1` and clear remediation instructions.
