# Spec Factory

**Hybrid (greenfield + brownfield), security-first, lightweight multi-agent AI software factory.**

`spec-factory` takes the best engineering patterns from **BMAD-METHOD**, **GitHub Spec Kit**, **OpenSpec**, **agency-agents**, **Gas Town**, and **OWASP**, and distills them into a single plain-Markdown/YAML source of truth (`core/`) projected cleanly to **Claude Code**, **OpenCode**, **Codex**, **Orca**, and **Cursor** via one zero-lock-in CLI (`npx spec-factory`).

> **Español:** Consulta la guía completa en español en [`docs/es/README.md`](./docs/es/README.md) y [`docs/es/getting-started.md`](./docs/es/getting-started.md).

---

## Why Spec Factory?

- **Hybrid by design:** Full specs (`specs/<id>/`) for **greenfield** projects and lightweight delta specs (`changes/<id>/` with `ADDED / MODIFIED / REMOVED` + `skip_specs: true` opt-out) for **brownfield** repos.
- **Only 5 essential roles:** `spec-architect`, `system-architect`, `builder`, `verifier-qa`, and `security-release` — zero artifact sprawl.
- **Author != Reviewer (enforced):** Role schemas and workflows forbid `builder` from approving its own work. A fresh `verifier-qa` session must emit `PASS` before `security-release` can approve.
- **Security-First (OWASP baseline):** Built-in `security-checklist.md` grounded in **OWASP Top 10:2025**, **OWASP LLM Top 10 v2.0**, **OWASP ASVS v5.0**, plus shift-left CI gates (`gitleaks`, `semgrep`).
- **One runtime (`Node >=20`):** No dual Node + Python requirement, no Docker/Dolt daemon, no API keys required.

---

## Hybrid Workflow

```mermaid
flowchart LR
    C["Constitution"] --> R{"New or existing?"}
    R -- "Greenfield" --> S["spec-architect: Spec"]
    R -- "Brownfield" --> E["spec-architect: Delta Spec"]
    S --> D["system-architect: Plan / ADR / Tasks"]
    E --> D
    D --> B["builder: Code + AAA Tests + Handoff"]
    B --> V["verifier-qa (fresh session): PASS / FAIL"]
    V -- "FAIL" --> B
    V -- "PASS" --> SEC["security-release: OWASP Gate + Archive"]
```

---

## Quick Start

```bash
# Initialize in any new or existing repo (all 5 tools, hybrid mode)
npx spec-factory init --tools all --mode hybrid

# Or pick specific tools
npx spec-factory init --tools claude,opencode,codex,cursor,orca --mode hybrid

# Preview without writing files
npx spec-factory init --tools claude --dry-run

# Validate schemas and check for local drift
npx spec-factory validate

# Safely sync updated templates without overwriting your edits (SHA-256 fingerprints)
npx spec-factory sync --dry-run

# Inspect local environment and available AI / security tools
npx spec-factory doctor
```

---

## Verified Tool Adapters

| Tool | Generated Artifacts |
| :--- | :--- |
| **Claude Code** (`claude`) | `.claude/skills/sf-*/SKILL.md`, `.claude/agents/sf-*.md`, managed `CLAUDE.md` block |
| **OpenCode** (`opencode`) | `.opencode/skills/sf-*/SKILL.md`, `.opencode/agents/sf-*.md`, managed `AGENTS.md` block |
| **OpenAI Codex** (`codex`) | `.agents/skills/sf-*/SKILL.md` *(detects legacy `.codex/skills`)*, managed `AGENTS.md` block |
| **Cursor** (`cursor`) | `.cursor/skills/sf-*/SKILL.md`, `.cursor/rules/spec-factory.mdc` |
| **Orca** (`orca`) | `.orca/playbooks/worktree-handoff.md`, managed `AGENTS.md` block |

Shared core files are installed once under `.spec-factory/` (including `constitution.md`, workflows, and templates: `spec.md`, `delta-spec.md`, `plan.md`, `adr.md`, `tasks.md`, `qa-report.md`, `handoff.md`, `security-checklist.md`, `perf-thresholds.md`).

---

## CLI Reference

| Command | Flags | Purpose |
| :--- | :--- | :--- |
| `init` | `--tools <list\|all>`, `--mode <hybrid\|greenfield\|brownfield>`, `--dry-run`, `--force`, `--json` | Scaffold roles, workflows, templates, and tool adapters |
| `sync` | `--dry-run`, `--force`, `--json` | Regenerate adapters using SHA-256 fingerprints to protect user edits |
| `validate` | `--core-dir <path>`, `--json` | Validate role/workflow schemas and detect local adapter drift |
| `doctor` | `--json` | Check Node version, git, AI harnesses, `gitleaks`, `semgrep`, and `k6` |

Exit codes: `0` success, `1` validation/error, `2` conflicts detected (rerun with `--force` to overwrite).

---

## Comparisons & Standards

See [`docs/comparison.md`](./docs/comparison.md) for an honest comparison against **BMAD-METHOD v7**, **GitHub Spec Kit**, **OpenSpec v2.4.2**, **agency-agents**, and **Gas Town**, plus the engineering & OWASP standards embedded in `spec-factory`.

## License

[MIT](./LICENSE)
