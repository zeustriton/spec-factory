# Research: Reference Repository Analysis

**Date**: 2026-12-27
**Feature**: `001-core-framework`
**Method**: Direct shallow-clone (`git clone --depth 1`) inspection of all three reference repositories.

---

## 1. `bmad-code-org/BMAD-METHOD` (v7)

- **Stack & Install**: Dual runtime requirement — Node.js 22+ (`npx bmad-method` / `npx skills add`) **and** Python (`uv` + `pyproject.toml`, `uv.lock`).
- **Layout**: `skills/{core-tools, method, toolsmith, founder, creative}/`, each skill packaged with `SKILL.md`, `bmod.toml`, `roster.toml`, `retired.toml`, `customize.toml`, `references/`, `scripts/`, `assets/`.
- **Core Delivery Roles (`skills/method/`)**: 6 persona agents (`bmad-agent-analyst`, `bmad-agent-pm`, `bmad-agent-po`, `bmad-agent-ux-designer`, `bmad-agent-architect`, `bmad-agent-dev`) plus 6 workflow skills (`bmad-build`, `bmad-build-auto`, `bmad-code-review`, `bmad-project-context`, `bmad-retrospective`, `bmad-walkthrough`).
- **Core Tools (`skills/core-tools/`)**: 14 directories (`bmad`, `bmad-brainstorming`, `bmad-party-mode`, `bmad-shard-pro`, `bmad-distill`, `bmad-review`, etc.).
- **Key Takeaways for `spec-factory`**:
  - **Adopt**: **Fast Lane vs Full Depth** routing so small changes skip heavy upfront docs; clean separation between build (`bmad-build`) and review (`bmad-code-review`).
  - **Avoid / Improve**: Dual Node + Python (`uv`) prerequisite, dozens of skills across 5+ modules, and extra TOML metadata files (`bmod.toml`, `roster.toml`, `retired.toml`, `customize.toml`). `spec-factory` keeps **1 runtime (Node >=20)**, **5 core roles**, and plain Markdown + YAML frontmatter.

---

## 2. `Fission-AI/OpenSpec` (`@fission-ai/openspec` v2.4.2)

- **Stack**: TypeScript / ESM / pnpm (`commander`-style CLI, `vitest`, `zod`).
- **Workflow Engine**: Declarative DAG in `schemas/spec-driven/schema.yaml`: `proposal.md` -> `specs/**/*.md` + `design.md` -> `tasks.md` -> `apply`.
- **Delta Spec Format** (`schemas/spec-driven/templates/spec.md`): Uses `## Purpose`, `## ADDED Requirements`, `### Requirement:`, `#### Scenario:` (`WHEN` / `THEN`).
- **Verified Tool Directory Conventions** (`src/core/config.ts`):
  - **Claude Code**: `.claude/skills`
  - **Codex**: `.agents/skills` (`.codex/skills` is explicitly marked as *legacy*!)
  - **Cursor**: `.cursor/skills` (`requiresIdeRestart: true`)
  - **OpenCode**: `.opencode/skills`
- **Key Patterns Observed**:
  - **Generated file fingerprinting** (`src/core/shared/generated-fingerprint.ts`, `released-generated-fingerprints.ts`) to distinguish untouched generated files from user edits during `sync`/`update`.
  - **`skip_specs: true` opt-out** in change metadata so pure refactors, tooling, or docs changes don't invent fake behavioral specs to pass validation.
  - **Per-group tests/docs rule** inside `schema.yaml`: each task group lands its own tests and docs rather than deferring testing to the end.
- **Key Takeaways for `spec-factory`**:
  - **Adopt**: Agent Skills directory conventions (especially `.agents/skills` for Codex), SHA-based fingerprinting for safe `sync`, `skip_specs: true` opt-out, and `WHEN`/`THEN` delta-spec scenarios.
  - **Avoid / Improve**: OpenSpec intentionally has no multi-agent role separation or explicit security/QA gate enforcement. `spec-factory` adds the 5 roles and *Author != Reviewer* gating.

---

## 3. `github/spec-kit` (`specify-cli` 1.5.2.dev0)

- **Stack**: Python `>=3.11` (`uv` + `hatchling`, `typer`, `pydantic`, `pyyaml`, `mcp`, `lark`).
- **Offline Bundling**: Ships `core_pack` inside the package so `specify init` works air-gapped without network access.
- **Workflow Schema** (`workflows/speckit/workflow.yml`, `schema_version: "1.0"`): Declarative YAML steps supporting explicit `type: gate` nodes (`verdict_input`, `options: [approve, reject]`, `on_reject: abort`).
- **Core Commands** (`templates/commands/`): `constitution`, `specify`, `clarify`, `plan`, `checklist`, `analyze`, `tasks`, `implement`, `converge`.
- **Key Takeaways for `spec-factory`**:
  - **Adopt**: `constitution.md` global guardrails, explicit `type: gate` (`approve`/`reject`) step definitions in YAML workflows, and offline-bundled `core/` templates inside the npm package.
  - **Avoid / Improve**: Python-only stack with heavier dependencies (`mcp`, `lark`, `pydantic`) and greenfield-first ceremony. `spec-factory` stays lightweight on Node/TypeScript with first-class brownfield delta specs.

---

## 4. `msitarzewski/agency-agents`

- **Scale & Structure**: 18+ divisions (`engineering/` with 60+ files, `security/`, `testing/`, `product/`, `project-management/`, `specialized/`, `strategy/`, etc.) driven by declarative `divisions.json` and `tools.json`.
- **Quality & Testing Tooling (`scripts/`)**: Dedicated `lint-agents.sh`, `check-tools.sh`, `check-divisions.sh`, `convert-outputs.sha256` (byte-for-byte deterministic output hash verification), plus targeted tests for slug collisions, frontmatter closing, folded YAML, and symlink ownership.
- **Role Prompt Anatomy** (verified in `engineering/`): High-signal sections — *Identity & Memory*, *Core Mission*, *Critical Rules* (hard non-negotiable invariants), and concrete deliverables.
- **Key Takeaways for `spec-factory`**:
  - **Adopt**: Declarative adapter registry metadata, byte-for-byte deterministic snapshot/hash tests for generated outputs, slug-collision checks, and the *Identity → Mission → Critical Rules* role prompt structure.
  - **Avoid / Improve**: Massive catalog sprawl (hundreds of personas across 18 divisions) and 94KB Bash installer (`install.sh`). `spec-factory` stays laser-focused on **5 core roles** and a clean TypeScript CLI.

---

## 5. `gastownhall/gastown` (moving active work to `gastownhall/gascity`)

- **Stack**: Heavy Go orchestration daemon (`go.mod`, Docker, Dolt, tmux, Kubernetes, OTel) designed for 20–30 simultaneous agents.
- **Core Patterns**:
  - **Persistent git-backed state** (Hooks + Beads ledger) so work survives agent restarts without losing context.
  - **Ephemeral worker sessions + persistent role identity** (`Polecats`) operating inside isolated **git worktrees** so parallel builders never collide.
  - **Coordinator (`Mayor`) + Worker (`Polecat` / `Crew`)** separation with explicit handoffs and mailboxes.
- **Key Takeaways for `spec-factory`**:
  - **Adopt**: A lightweight **git-backed `handoff.md` template** and **isolated git worktree playbook** (especially for the `orca` adapter) so a fresh `verifier-qa` session can pick up exactly where `builder` left off.
  - **Avoid / Improve**: Rebuilding a Go/Docker/tmux/Dolt daemon. Runtime orchestration belongs to the user's harness (e.g., Orca, Claude Code, Codex), while `spec-factory` stays a zero-infrastructure framework.

---

## 6. OWASP Security-First Baseline (4 Official Repos Audited)

Direct inspection of:
- **`OWASP/Top10` (2025 Edition — `2025/docs/en/`)**:
  - `A01:2025` Broken Access Control
  - `A02:2025` Security Misconfiguration
  - `A03:2025` Software Supply Chain Failures *(elevated 2025 focus)*
  - `A04:2025` Cryptographic Failures
  - `A05:2025` Injection
  - `A06:2025` Insecure Design
  - `A07:2025` Authentication Failures
  - `A08:2025` Software or Data Integrity Failures
  - `A09:2025` Security Logging and Alerting Failures
  - `A10:2025` Mishandling of Exceptional Conditions *(new in 2025)*
- **`OWASP/www-project-top-10-for-large-language-model-applications` (`2_0_vulns/` — v2.0)**:
  - `LLM01` Prompt Injection, `LLM02` Sensitive Information Disclosure, `LLM03` Supply Chain, `LLM04` Data & Model Poisoning, `LLM05` Improper Output Handling, `LLM06` Excessive Agency, `LLM07` System Prompt Leakage, `LLM08` Vector & Embedding Weaknesses, `LLM09` Misinformation, `LLM10` Unbounded Consumption.
- **`OWASP/ASVS` (v5.0 — `5.0/en/`)**: 17 verification chapters (`V1` Encoding & Sanitization through `V17` WebRTC), providing testable verification controls for `verifier-qa` and `security-release`.
- **`OWASP/CheatSheetSeries` (`cheatsheets/`)**: Highly actionable AI & AppSec sheets verified in repo — `AI_Agent_Security_Cheat_Sheet.md`, `LLM_Prompt_Injection_Prevention_Cheat_Sheet.md`, `MCP_Security_Cheat_Sheet.md`, `Secure_Coding_with_AI_Cheat_Sheet.md`, `Software_Supply_Chain_Security_Cheat_Sheet.md`, and `Secrets_Management_Cheat_Sheet.md`.

**How `spec-factory` operationalizes this (without bloat)**:
- **`spec-architect`** adds a compact *Security & Trust Boundaries* block in every `spec.md` / `delta-spec.md`.
- **`builder`** follows secure-by-default rules (no hardcoded secrets, strict input validation, fail-closed error handling per `A10:2025`, least-privilege dependencies per `A03:2025`).
- **`security-release`** enforces `core/templates/security-checklist.md`, mapped directly to **OWASP Top 10:2025**, **LLM Top 10 v2.0** (when the target project uses LLMs/agents/MCP), and **ASVS v5.0** spot checks.

---

## 7. Architecture, Clean Code, Testing & Performance (Best-in-Class Picks)

Ruthlessly curated — only the highest-signal standard per discipline:

| Discipline | Reference Repo | What `spec-factory` Adopts (No Bloat) |
| :--- | :--- | :--- |
| **Architecture Decisions** | `adr/madr` *(cloned)* | Minimal ADR template (`adr-template-minimal.md`): *Context & Problem Statement → Considered Options → Decision Outcome → Consequences* |
| **System Design** | `donnemartin/system-design-primer` | Explicit trade-offs table inside `plan.md` (scalability, availability vs consistency CP/AP, latency, cost) |
| **Clean Code (TS/JS)** | `labs42io/clean-code-typescript` *(cloned)* | `builder` critical rules: clear naming, small single-responsibility functions, SOLID, strict error handling, zero swallowed exceptions |
| **Functional Testing** | `goldbergyoni/javascript-testing-best-practices` *(cloned)* | Golden Rule (flat, independent, readable AAA tests), backend/frontend test separation, and CI license/quality checks |
| **Stress & Load Testing** | `grafana/k6` | Optional `perf-test` gate template covering 5 profiles (**smoke, load, stress, spike, soak**) with hard CI **thresholds** (`p(95)<500ms`, `http_req_failed<0.01`, `checks>0.99`) |
| **Security Testing (CI)** | `gitleaks/gitleaks` + `semgrep/semgrep` | 3-layer shift-left security: pre-commit secrets (`gitleaks`), PR SAST (`semgrep`, already installed locally at `~/.local/bin/semgrep`), and least-privilege SHA-pinned CI actions |

---

## Synthesis: Changes Applied to `spec-factory` Spec & Plan

1. **Codex Adapter Path Corrected**: Emit `.agents/skills/sf-*/SKILL.md` (with `.codex/skills` detected only as legacy), aligning with OpenSpec v2.4.2.
2. **Standardized Agent Skills Layout**: All CLI adapters (`claude`, `opencode`, `codex`, `cursor`) emit `SKILL.md` inside their verified `skillsDir` conventions.
3. **Fingerprint-Based Safe `sync`**: Track content hashes (SHA-256) of generated files so `spec-factory sync` accurately detects user edits before overwriting.
4. **Declarative Review Gates**: Workflow YAML files support `type: gate` with `options: [approve, reject]` and `on_reject: abort` (inspired by Spec Kit 1.5.2).
5. **Fast Lane & `skip_specs: true`**: Support a lightweight fast lane for small changes (inspired by BMAD v7) and explicit `skip_specs: true` for refactors/docs/tooling (inspired by OpenSpec v2.4.2).
6. **High-Signal Role Anatomy**: Every role enforces *Identity → Mission → Critical Rules → Inputs/Outputs → Forbidden Actions* (inspired by `agency-agents`).
7. **Deterministic Output Tests & Slug Collision Checks**: Automated tests verify adapter outputs are deterministic and collision-free (inspired by `agency-agents`'s `convert-outputs.sha256` and `test-convert-slug-collisions.sh`).
8. **Git-Backed Handoff & Worktree Isolation**: Add a `handoff.md` template and parallel worktree instructions for `builder` → `verifier-qa` handoffs (inspired by `gastown`).
9. **Single Runtime Advantage**: Node.js `>=20` only (no dual Node + Python requirement like BMAD v7, no Go/Docker/Dolt daemon like `gastown`).
