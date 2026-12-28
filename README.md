<p align="center">
  <img src="./assets/banner.svg" alt="Spec Factory — Hybrid, Security-First AI Software Factory" width="100%"/>
</p>

<p align="center">
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-0EA5E9?style=flat-square"/></a>
  <img alt="Version 1.2.0" src="https://img.shields.io/badge/version-1.2.0-6366F1?style=flat-square"/>
  <img alt="Node 20 plus" src="https://img.shields.io/badge/Node-20%2B-339933?style=flat-square&logo=node.js&logoColor=white"/>
  <img alt="TypeScript 5.x" src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white"/>
  <img alt="OWASP Top 10:2025" src="https://img.shields.io/badge/OWASP-Top%2010%3A2025%20%2B%20LLM%20v2.0-10B981?style=flat-square&logo=owasp&logoColor=white"/>
  <img alt="Tests 102 passing" src="https://img.shields.io/badge/tests-102%20passing-10B981?style=flat-square"/>
  <img alt="Zero secrets" src="https://img.shields.io/badge/gitleaks-0%20leaks-059669?style=flat-square"/>
  <a href="https://github.com/zeustriton/spec-factory/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/zeustriton/spec-factory/actions/workflows/ci.yml/badge.svg"/></a>
</p>

<p align="center">
  <strong>English</strong> ·
  <a href="./docs/es/README.md">Español</a> ·
  <a href="./docs/es/getting-started.md">Guía Rápida (ES)</a> ·
  <a href="./docs/comparison.md">Comparison</a> ·
  <a href="./CHANGELOG.md">Changelog</a>
</p>

---

### Stop letting AI coding agents turn unstated assumptions into unreviewed code.

**`spec-factory`** gives you a **hybrid, security-first, token-efficient software factory** powered by **one source of truth (`core/`)** that syncs cleanly into **Claude Code, OpenCode, Codex, Orca, and Cursor** — and orchestrates **GitHub Spec Kit**, **OpenSpec**, and **BMAD-METHOD**.

```text
→ hybrid, not greenfield-only       (full specs + OpenSpec-style delta specs)
→ 5 sharp roles, not 50 personas    (no context bloat or heavy ceremony)
→ on-demand UX, not token tax       (ux-spec.md + WCAG 2.2 AA gate only on UI changes)
→ real engine bridges, not promises (allowlisted engine run, atomic archive, _bmad-output/ import)
→ Author != Reviewer, enforced      (fresh QA session required before release)
→ OWASP-first, mechanically gated   (check-gate + gitleaks + semgrep + osv-scanner)
→ cross-platform (Win/Linux/macOS)  (safe .cmd shims, CRLF-safe hashing, CI 5/5 green)
→ core-first profiles (doctor)      (--profile core needs only node + git; 0 external tools required)
→ native .NET / Windows support     (dotnet-vuln NuGet scan, csharp-ls probe, read-only MCP orphan check)
```

<p align="center">
  <img src="./assets/factory-flow.svg" alt="Spec Factory Hybrid 5-Role Pipeline" width="100%"/>
</p>

---

## See it in action

```console
$ spec-factory init --tools all --mode hybrid --with-hooks

spec-factory initialized (hybrid) for tools: claude, opencode, codex, cursor, orca
  [create] .claude/skills/sf-builder/SKILL.md
  [create] .opencode/skills/sf-verifier-qa/SKILL.md
  [create] .agents/skills/sf-security-release/SKILL.md
  [create] .cursor/rules/spec-factory.mdc
  [create] .orca/playbooks/worktree-handoff.md
  [create] .spec-factory/templates/security-checklist.md
  [create] .spec-factory/templates/codebase-memory-guide.md
  [create] .pre-commit-config.yaml
  [create] .gitleaks.toml
  [create] .semgrepignore
  [create] AGENTS.md
  [create] CLAUDE.md

$ spec-factory check-gate changes/my-change
Gate PASSED for changes/my-change (12 checks)
  [OK] spec-artifact      Found delta-spec.md
  [OK] spec-contract      ADDED/MODIFIED/REMOVED section(s)
  [OK] qa-verdict         PASS
  [OK] qa-independence    Independent Reviewer Session recorded
  [OK] security-verdict   APPROVED
  [OK] no-placeholders    No unfilled template placeholders found
  [OK] npm-audit          0 high/critical runtime vulnerabilities
  [OK] osv-scanner        0 known vulnerabilities (multi-ecosystem OSV)

$ spec-factory doctor
Upstream SDD Engines (orchestrated):
  [OK] specify              specify 0.16.5.dev0 [bridged]
  [OK] openspec             1.11.0 [bridged]
  [--] bmad-method          not found on PATH [passthrough]  -> install: npm install -g bmad-method

Workspace Engine Artifacts (detected locally):
  [--] openspec-ws          not initialized in workspace
  [OK] specify-ws           .specify (10 speckit-* skills)
  [--] bmad-ws              not initialized in workspace

Security & Perf Scanners:
  [OK] gitleaks             8.30.1
  [OK] k6                   v2.4.0
```

---

## Real Engine Bridges & On-Demand UX

Most multi-agent wrappers only *mention* upstream frameworks in docs. `spec-factory` wires them **concretely** — without adding a 6th always-on role or inflating `AGENTS.md` / `CLAUDE.md`:

- **On-demand UX workflow ([`core/templates/ux-spec.md`](./core/templates/ux-spec.md)):**
  - Scaffold with `spec-factory new-change <slug> --with-ux` or `spec-factory ux <slug>`.
  - Includes user journeys, information architecture, **`loading` / `empty` / `error` / `success` states matrix**, **WCAG 2.2 AA accessibility checklist**, responsive breakpoints, and QA criteria.
  - `check-gate` enforces **`ux-states`**, **`ux-a11y`** (zero unchecked `- [ ]`), and placeholders **only when `ux-spec.md` exists** — backend/CLI changes carry zero overhead.
  - Safe BMAD import: `spec-factory ux <slug> --from-bmad` (or `--import <path>`) pulls `.md`/`.markdown` artifacts from `_bmad-output/` with `realpathSync` confinement (blocks traversal, junctions, and non-markdown files like `.env`).
- **Allowlisted engine execution (`spec-factory engine run`):**
  - **OpenSpec (`[bridged]`):** verified allowlist against `openspec 1.11.0` (`init`, `status`, `validate`, `instructions`, `templates`, `schemas`, `context`, `doctor`, `archive`, `list`, `show`).
  - **GitHub Spec Kit (`[bridged]`):** verified allowlist against `specify 0.16.5.dev0` (`init`, `check`, `workflow`, `event`, `extension`, `preset`, `bundle`, `integration`, `version`).
  - **BMAD-METHOD (`[passthrough]`):** honestly labeled until installed; no invented CLI flags — use `delegate bmad-method` or import its `_bmad-output/` UX artifacts.
- **Gate-enforced archive (`spec-factory archive <slug>`):**
  - Refuses to archive any change failing `check-gate` (no `--skip-gate` bypass).
  - Validates `YYYY-MM-DD` dates, uses atomic backup + rollback on `--force`, merges delta specs into `specs/<slug>.md` (or respects `skip_specs: true`), and delegates to `openspec archive <slug> --yes` when an OpenSpec change exists.
- **Cross-platform Windows + Linux + macOS:**
  - Safe Windows `.cmd` / `npm-cli.js` execution with `shell: false`, CRLF → LF SHA-256 normalization (no false drift under `core.autocrlf=true`), transactional conflict preflight in `init`/`sync`/`new-change`, multi-OS scanner install hints (`winget`/`scoop`/`brew`), and SHA-pinned `gitleaks` + `windows-latest` CI.

---

## Token Efficiency & Stack-Aware Rules

Prompt rules in `AGENTS.md` / `CLAUDE.md` are re-sent on **every turn**. `spec-factory` avoids bloating context while still protecting you from blind spots:

- **Universal rules stay ultra-compact** (10 lines) and point agents to query **`codebase-memory-mcp`** before broad greps or full-file reads.
- **Mechanical gates over hope:** `check-gate`, `.pre-commit-config.yaml`, `gitleaks`, `semgrep`, `npm audit`, and `osv-scanner` block bad releases even if an agent skips reading a doc.
- **Automatic `.NET / C#` detection:** when `spec-factory init` detects `*.sln`, `*.slnx`, or `*.csproj`, it appends a concise 4-line inline warning about `codebase-memory-mcp`'s 3 documented `.NET` limitations (no Roslyn semantics, `search_code` timeouts on large C# files, memory growth / Windows orphaned processes) with **`dotnet build` / Roslyn** fallbacks. Non-.NET repos pay **zero extra tokens**.

---

## Quick Start

```bash
# Option A: Run directly via npx (after v1.0.0 publish completes on npmjs.com)
npx spec-factory@latest init --tools all --mode hybrid --with-hooks

# Option B: Clone and build from GitHub
git clone https://github.com/zeustriton/spec-factory.git
cd spec-factory && npm ci && npm run build && npm link

# Scaffold a new brownfield change directory (add --with-ux for UI changes)
spec-factory new-change add-rate-limit
spec-factory new-change checkout-flow --with-ux

# Or add/import a UX spec into an existing change (from template or _bmad-output/)
spec-factory ux checkout-flow --from-bmad

# Verify contracts, independent QA, OWASP checklist, optional UX gate, placeholders, npm audit & osv-scanner
spec-factory check-gate changes/add-rate-limit

# Archive a passing change (merges delta into specs/<slug>.md, or delegates to openspec archive)
spec-factory archive add-rate-limit

# Run allowlisted upstream engine actions (real CLI power with shell: false)
spec-factory engine run openspec schemas
spec-factory engine run specify version

# Core-first diagnostics (choose core, security, or full)
spec-factory doctor --profile core
spec-factory doctor --profile security
spec-factory doctor

# Preview or apply upstream SDD engine installs (opt-in only)
spec-factory bootstrap
spec-factory bootstrap --apply

# Escape hatch: pass flags directly to an installed upstream engine
spec-factory delegate specify --version
```

---

## Verified Tool Adapters

| Tool | Generated Artifacts | Highlights |
| :--- | :--- | :--- |
| **Claude Code** (`claude`) | `.claude/skills/sf-*/SKILL.md`, `.claude/agents/sf-*.md`, `CLAUDE.md` | Compact managed block + auto `.NET` detection |
| **OpenCode** (`opencode`) | `.opencode/skills/sf-*/SKILL.md`, `.opencode/agents/sf-*.md`, `AGENTS.md` | Native Agent Skills layout |
| **OpenAI Codex** (`codex`) | `.agents/skills/sf-*/SKILL.md`, `AGENTS.md` | Uses current `.agents/skills`; warns on legacy `.codex/skills` |
| **Cursor** (`cursor`) | `.cursor/skills/sf-*/SKILL.md`, `.cursor/rules/spec-factory.mdc` | Always-apply rule + reload hint |
| **Orca** (`orca`) | `.orca/playbooks/worktree-handoff.md`, `AGENTS.md` | Parallel git worktree & fresh-session handoffs |

Shared templates (12 total) live once under `.spec-factory/templates/` (source: [`core/templates/`](./core/templates/)): `constitution.md`, `spec.md`, `delta-spec.md`, `plan.md`, `adr.md`, `tasks.md`, [`ux-spec.md`](./core/templates/ux-spec.md), `qa-report.md`, `handoff.md`, `security-checklist.md`, `perf-thresholds.md` (`grafana/k6`), and `codebase-memory-guide.md`.

---

## CLI Reference

| Command | Flags | Exit Codes |
| :--- | :--- | :--- |
| `init` | `--tools <list\|all>`, `--mode <hybrid\|greenfield\|brownfield>`, `--with-hooks`, `--dry-run`, `--force`, `--json` | `0` ok · `1` error · `2` conflict |
| `sync` | `--dry-run`, `--force`, `--json` | `0` ok · `1` error · `2` conflict |
| `validate` | `--core-dir <path>`, `--json` | `0` valid · `1` invalid or drift |
| `doctor` | `--profile <core\|security\|full>`, `--json` | `0` ok · `1` Node `<20` or invalid profile |
| `bootstrap` | `--apply`, `--json` | `0` ok · `1` error |
| `delegate` | `<specify\|openspec\|bmad-method> [args...]` | forwarded exit code |
| `new-change` | `<slug>`, `--tier <trivial\|standard\|critical>`, `--skip-specs`, `--with-ux`, `--dry-run`, `--force`, `--json` | `0` ok · `1` error · `2` conflict |
| `ux` | `<slug>`, `--import <path>`, `--from-bmad`, `--dry-run`, `--force`, `--json` | `0` ok · `1` error · `2` conflict |
| `archive` | `<slug>`, `--no-audit`, `--dry-run`, `--force`, `--json` | `0` ok · `1` gate/error · `2` conflict |
| `engine run` | `<specify\|openspec\|bmad-method> <action> [args...]` | forwarded exit code |
| `check-gate` | `<path>`, `--tier <trivial\|standard\|critical>`, `--strict-trace`, `--verify-cmd <cmd>`, `--no-audit`, `--json` | `0` pass · `1` fail |

---

## Roadmap

- [x] **v0.1** — Core schema, 5 roles, hybrid workflows, 10 templates, 5 adapters, `init`/`sync`/`validate`/`doctor`, 21 tests, bilingual docs
- [x] **v0.2** — Real-world dogfooding, `new-change`, mechanical `check-gate`, SHA-pinned GitHub Actions CI
- [x] **v0.3** — Evidence-based gates (`spec-contract`, `no-placeholders`, live `npm audit`, `qa-independence`), `zod@^4.6.7`
- [x] **v0.4** — Upstream orchestrator (`bootstrap`, `delegate`, grouped `doctor`) + `codebase-memory-mcp` detection
- [x] **v0.5 / v0.5.1** — `--with-hooks` (`gitleaks` + `semgrep`), `semgrep-mcp`, `osv-scanner`, `trivy`, token-efficient guide & `.NET` caveats
- [x] **v0.6** — Auto `.NET / C#` detection across all 5 adapters, multi-ecosystem `osv-scanner` gate, aligned `0.6.0` release & `CHANGELOG.md`
- [x] **v0.6.2** — Cross-platform Windows + Linux + macOS support (`spawnCrossPlatform`, CRLF→LF hashing, multi-OS hints, `windows-latest` CI matrix)
- [x] **v0.7.0** — Developer polish & hardening (transactional preflight, `new-change` hint, `gitleaks` CI job, `osv-scanner` stderr diagnostics, updated `pre-commit` revs, Windows `platform.ts` hardening)
- [x] **v0.8.0** — Concrete UX workflow (`ux-spec.md`, `--with-ux`, conditional `check-gate`), real engine bridges (`ux`, `archive`, `engine run`), and honest capability/workspace reporting in `doctor`
- [x] **v1.0.0** — Public npm release preparation (`publishConfig`, `prepublishOnly`, LF shebang, provenance `.github/workflows/release.yml`, tarball verification)
- [x] **v1.1.0** — Zero-friction risk tiers (`trivial`/`standard`/`critical` with anti-downgrade guard), `FR-xxx` traceability (`--strict-trace`), safe `--verify-cmd`, and honest business-logic disclaimer
- [x] **v1.2.0** — Core-first `doctor --profile core|security|full` (0 external tools required), native `.NET` NuGet vulnerability check (`dotnet-vuln`), `csharp-ls` probe, and read-only Windows `codebase-memory-mcp.exe` orphan PID check
- [ ] **v2.0.0** — Lean zero-noise core (`init --local`, 1-file `.specs/<slug>.md`, strict-by-default `verify --save-cmd --audit-baseline`, removal of heavy scaffolding & upstream engine wrappers — see [`docs/v2-0-0-deletion-spec.md`](./docs/v2-0-0-deletion-spec.md))

---

## Built on Proven Open-Source Standards

<details>
<summary><strong>See audited reference projects</strong></summary>

- **Methodology & Multi-Agent:** `bmad-code-org/BMAD-METHOD` (v7), `Fission-AI/OpenSpec` (v2.4.2), `github/spec-kit` (1.5.2.dev0), `msitarzewski/agency-agents`, `gastownhall/gastown`
- **Security (OWASP):** `OWASP/Top10` (2025), `OWASP` LLM Top 10 (v2.0), `OWASP/ASVS` (v5.0), `OWASP/API-Security`, `OWASP/AISVS`, `OWASP/CheatSheetSeries`
- **Engineering, Memory & Scanners:** `adr/madr`, `donnemartin/system-design-primer`, `labs42io/clean-code-typescript`, `goldbergyoni/javascript-testing-best-practices`, `grafana/k6`, `DeusData/codebase-memory-mcp`, `gitleaks/gitleaks`, `semgrep/semgrep`, `semgrep/mcp`, `google/osv-scanner`, `aquasecurity/trivy`

Read the side-by-side matrix in **[`docs/comparison.md`](./docs/comparison.md)**.

</details>

---

## License

[MIT](./LICENSE) · Built by the `spec-factory` community.
