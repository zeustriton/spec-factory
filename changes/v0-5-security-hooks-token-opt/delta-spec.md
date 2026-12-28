---
change_id: "v0-5-security-hooks-token-opt"
mode: brownfield
skip_specs: false
status: approved
---

# Delta Spec: Pre-Commit Security Hooks, Expanded Tool Registry & Token Optimization (v0.5)

## Why
Shift-left security works best when secrets and OWASP issues are blocked **before** commit and when AI agents don't waste tokens re-reading giant context files on every turn.

## Impact
- `src/core/engines.ts` — adds `semgrep-mcp` (MCP_TOOLS) and `pre-commit`, `osv-scanner`, `trivy` (SECURITY_SCANNERS).
- `src/adapters/render.ts` — adds `renderSecurityHookFiles()` (`.pre-commit-config.yaml`, safe `.gitleaks.toml`, `.semgrepignore`) and keeps `renderManagedGuide()` ultra-compact with progressive disclosure + `codebase-memory-mcp` guidance.
- `src/cli/commands/init.ts` & `src/cli/index.ts` — adds `--with-hooks` option to scaffold the security hook starter files.
- `core/templates/security-checklist.md` — adds concise `OWASP API Security Top 10` and `OWASP AISVS` lines.
- `tests/integration/v05.test.ts` — verifies registry, `--with-hooks`, safe `.gitleaks.toml` (does NOT blind-ignore `tests/`), and compact token-friendly `AGENTS.md` block.

## ADDED Requirements
- **`--with-hooks`** generates `.pre-commit-config.yaml` (`gitleaks` + `semgrep --config=p/owasp-top-ten`), `.gitleaks.toml` (narrow mock-only allowlist — never ignores whole `tests/` dirs), and `.semgrepignore`.
- **`MCP_TOOLS`** includes `codebase-memory-mcp` and `semgrep-mcp`.
- **`SECURITY_SCANNERS`** includes `gitleaks`, `semgrep`, `pre-commit`, `osv-scanner`, `trivy`, `k6`.

## MODIFIED Requirements
- `renderManagedGuide()` stays compact (`<= 28` lines) to minimize per-turn token usage, directing agents to load templates on demand and query `codebase-memory-mcp`.

## Security & Trust Boundaries (OWASP)
- **No blind secret ignores (`A02:2025`)**: `.gitleaks.toml` must NOT exclude `tests/` wholesale.
- **No silent installs (`LLM06`)**: `bootstrap --apply` remains explicit.
