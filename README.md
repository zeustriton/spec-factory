<p align="center">
  <img src="./assets/banner.svg" alt="Spec Factory — Hybrid, Security-First AI Software Factory" width="100%"/>
</p>

<p align="center">
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-0EA5E9?style=flat-square"/></a>
  <img alt="Node >=20" src="https://img.shields.io/badge/Node-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white"/>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white"/>
  <img alt="OWASP Top 10:2025" src="https://img.shields.io/badge/OWASP-Top%2010%3A2025%20%2B%20LLM%20v2.0-10B981?style=flat-square&logo=owasp&logoColor=white"/>
  <img alt="Tests: 21 passing" src="https://img.shields.io/badge/tests-21%20passing-10B981?style=flat-square"/>
  <img alt="Zero secrets" src="https://img.shields.io/badge/gitleaks-0%20leaks-059669?style=flat-square"/>
</p>

<p align="center">
  <strong>English</strong> ·
  <a href="./docs/es/README.md">Español</a> ·
  <a href="./docs/es/getting-started.md">Guía Rápida (ES)</a> ·
  <a href="./docs/comparison.md">Comparison</a>
</p>

---

### Stop letting AI coding agents turn unstated assumptions into unreviewed code.

**`spec-factory`** gives you a **hybrid, security-first, low-friction software factory** powered by **one source of truth (`core/`)** that syncs cleanly into **Claude Code, OpenCode, Codex, Orca, and Cursor**.

```text
→ hybrid, not greenfield-only       (full specs + OpenSpec-style delta specs)
→ 5 sharp roles, not 50 personas    (no context bloat or heavy ceremony)
→ Author != Reviewer, enforced      (fresh QA session required before release)
→ OWASP-first, not bolted on later  (Top 10:2025 + LLM v2.0 + ASVS v5.0 built in)
→ one runtime (Node >= 20)          (no Python + Docker + daemon setup)
```

<p align="center">
  <img src="./assets/factory-flow.svg" alt="Spec Factory Hybrid 5-Role Pipeline" width="100%"/>
</p>

---

## See it in action

```console
$ npx spec-factory init --tools all --mode hybrid

spec-factory initialized (hybrid) for tools: claude, opencode, codex, cursor, orca
  [create] .claude/skills/sf-builder/SKILL.md
  [create] .opencode/skills/sf-verifier-qa/SKILL.md
  [create] .agents/skills/sf-security-release/SKILL.md
  [create] .cursor/rules/spec-factory.mdc
  [create] .orca/playbooks/worktree-handoff.md
  [create] .spec-factory/templates/security-checklist.md
  [create] AGENTS.md
  [create] CLAUDE.md

$ npx spec-factory validate
Validation passed: 5 roles, 2 workflows, 10 templates.

$ npx spec-factory doctor
  [OK] node       v26.5.0
  [OK] git        git version 2.39.1
  [OK] claude     2.1.353 (Claude Code)
  [OK] opencode   opencode v2.6.7
  [OK] orca       1.4.324
  [OK] gitleaks   8.30.1
```

---

## Why teams switch to `spec-factory`

| The Pain Today | How `spec-factory` Solves It |
| :--- | :--- |
| Heavy multi-module frameworks feel like waterfall | **5 essential roles**, Fast Lane for small tasks, and `skip_specs: true` for pure refactors/docs |
| Specs work only for brand-new repos | **Hybrid workflows:** full `specs/<id>/` for greenfield **and** `ADDED/MODIFIED/REMOVED` delta specs for brownfield |
| The same AI session writes and approves its own bugs | Schema-enforced **`can_approve_own_work: false`** + `handoff.md` into a **fresh `verifier-qa` session** |
| Security is forgotten until after shipping | Built-in **OWASP Top 10:2025**, **LLM Top 10 v2.0**, **ASVS v5.0**, `gitleaks`, and `semgrep` gates |
| Updating templates wipes out your custom rules | **SHA-256 manifest fingerprints** + idempotent `AGENTS.md` / `CLAUDE.md` managed blocks |

---

## Quick Start

```bash
# Install all 5 tool adapters in hybrid mode
npx spec-factory init --tools all --mode hybrid

# Or choose only the tools you use
npx spec-factory init --tools claude,opencode,codex,cursor,orca --mode hybrid

# Preview safely before writing a single file
npx spec-factory init --tools all --dry-run

# Validate schemas and detect drift
npx spec-factory validate

# Sync updates without overwriting your local edits
npx spec-factory sync --dry-run

# Check your local AI & security toolchain
npx spec-factory doctor
```

---

## Verified Tool Adapters

| Tool | Generated Artifacts | Highlights |
| :--- | :--- | :--- |
| **Claude Code** (`claude`) | `.claude/skills/sf-*/SKILL.md`, `.claude/agents/sf-*.md`, `CLAUDE.md` | Managed block preserves existing rules |
| **OpenCode** (`opencode`) | `.opencode/skills/sf-*/SKILL.md`, `.opencode/agents/sf-*.md`, `AGENTS.md` | Native Agent Skills layout |
| **OpenAI Codex** (`codex`) | `.agents/skills/sf-*/SKILL.md`, `AGENTS.md` | Uses current `.agents/skills`; warns on legacy `.codex/skills` |
| **Cursor** (`cursor`) | `.cursor/skills/sf-*/SKILL.md`, `.cursor/rules/spec-factory.mdc` | Always-apply rule + reload hint |
| **Orca** (`orca`) | `.orca/playbooks/worktree-handoff.md`, `AGENTS.md` | Parallel git worktree & fresh-session handoffs |

Shared templates live once under `.spec-factory/templates/`: `constitution.md`, `spec.md`, `delta-spec.md`, `plan.md`, `adr.md`, `tasks.md`, `qa-report.md`, `handoff.md`, `security-checklist.md`, and `perf-thresholds.md` (`grafana/k6`).

---

## CLI Reference

| Command | Flags | Exit Codes |
| :--- | :--- | :--- |
| `init` | `--tools <list\|all>`, `--mode <hybrid\|greenfield\|brownfield>`, `--dry-run`, `--force`, `--json` | `0` ok · `1` error · `2` conflict |
| `sync` | `--dry-run`, `--force`, `--json` | `0` ok · `1` error · `2` conflict |
| `validate` | `--core-dir <path>`, `--json` | `0` valid · `1` invalid or drift |
| `doctor` | `--json` | `0` ok · `1` Node `<20` |

---

## Built on Proven Open-Source Standards

<details>
<summary><strong>See all 15 audited reference projects</strong></summary>

- **Methodology & Multi-Agent:** `bmad-code-org/BMAD-METHOD` (v7), `Fission-AI/OpenSpec` (v2.4.2), `github/spec-kit` (1.5.2.dev0), `msitarzewski/agency-agents`, `gastownhall/gastown`
- **Security (OWASP):** `OWASP/Top10` (2025), `OWASP` LLM Top 10 (v2.0), `OWASP/ASVS` (v5.0), `OWASP/CheatSheetSeries`
- **Engineering & Quality:** `adr/madr`, `donnemartin/system-design-primer`, `labs42io/clean-code-typescript`, `goldbergyoni/javascript-testing-best-practices`, `grafana/k6`, `gitleaks/gitleaks`, `semgrep/semgrep`

Read the honest side-by-side matrix in **[`docs/comparison.md`](./docs/comparison.md)**.

</details>

---

## Roadmap

- [x] **v0.1** — Core schema, 5 roles, hybrid workflows, 10 templates, 5 adapters, `init`/`sync`/`validate`/`doctor`, 21 tests, bilingual docs
- [ ] **v0.2** — Real-world dogfooding case study & GitHub Actions CI (`gitleaks` + `semgrep` + tests, SHA-pinned)
- [ ] **v0.3** — Interactive `init` wizard & `change` scaffolding command (`spec-factory new-change`)
- [ ] **v1.0** — Public npm release (`npx spec-factory`)

---

## License

[MIT](./LICENSE) · Built by the `spec-factory` community.
