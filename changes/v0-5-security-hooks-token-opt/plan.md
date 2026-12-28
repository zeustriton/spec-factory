# Implementation Plan: v0.5 Security Hooks & Token Optimization

Zero new npm dependencies. All changes reuse `applyPlannedFiles()`, `UPSTREAM_ENGINES`/`MCP_TOOLS`/`SECURITY_SCANNERS`, and existing CLI flags.

- Keep `renderManagedGuide()` compact (progressive disclosure — deep templates stay in `.spec-factory/templates/` and are read only when needed).
- Safe `.gitleaks.toml` uses narrow placeholder-regex allowlist instead of ignoring `tests/`.
- `.pre-commit-config.yaml` runs `gitleaks` and `semgrep --config=p/owasp-top-ten` on staged/changed files only (fast + low noise).
