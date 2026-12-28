# Feature Specification: Spec Factory v0.1 Core Framework & CLI

**Feature Branch**: `001-core-framework`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "Build a hybrid (greenfield + brownfield), lightweight alternative to BMAD-METHOD combining the best of BMAD roles, Spec Kit constitution/rigor, and OpenSpec delta specs, targeting Claude Code, OpenCode, Codex, Orca, and Cursor, with a TypeScript/npx CLI, English primary repo + Spanish guide."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Initialize a Hybrid Spec Factory in Any Repo (Priority: P1)

As a developer, I want to run `npx spec-factory init` inside a new or existing repository and select one or more AI coding tools (`claude`, `opencode`, `codex`, `orca`, `cursor`) so that the 5 core roles, constitution template, and hybrid workflows are installed in a single command without bloating my repo.

**Why this priority**: This is the core MVP entry point. Without clean scaffolding from a single source of truth, none of the workflows or adapters deliver value.

**Independent Test**: Run `spec-factory init --tools claude,opencode --mode hybrid` in an empty temporary directory and in a directory with existing source files; verify expected config files are created deterministically and no existing files are overwritten silently.

**Acceptance Scenarios**:

1. **Given** an empty directory, **When** the user runs `spec-factory init --tools claude,cursor --mode hybrid`, **Then** the CLI creates `.spec-factory/` (constitution, templates, active specs/changes folders), `.claude/` (commands/agents/CLAUDE.md snippet), and `.cursor/` (rules/commands), exiting with code `0`.
2. **Given** an existing project containing `CLAUDE.md` or `AGENTS.md`, **When** the user runs `spec-factory init --tools opencode,codex`, **Then** existing user content is preserved (managed block insertion or non-destructive warning) unless `--force` is passed.
3. **Given** the user passes `--dry-run`, **When** `spec-factory init` executes, **Then** no files are written and a complete list of planned file operations is printed (text or `--json`).

---

### User Story 2 - Run Hybrid Workflows (Greenfield & Brownfield) with 5 Core Roles (Priority: P1)

As a developer working with AI agents, I want clear, lightweight Markdown definitions for **5 specialized roles** (`spec-architect`, `system-architect`, `builder`, `verifier-qa`, `security-release`) and two workflows (`greenfield` full spec and `brownfield` delta spec with `ADDED / MODIFIED / REMOVED`), enforcing that the agent that builds code cannot approve its own review.

**Why this priority**: This is the exact differentiator over BMAD-METHOD (fewer roles, less ceremony), Spec Kit (first-class brownfield deltas), and OpenSpec (multi-agent separation and QA/security gates).

**Independent Test**: Inspect generated role/workflow artifacts across all 5 tools and verify every role defines mission, inputs, outputs, forbidden actions, and handoff rules; verify delta-spec template supports `ADDED`, `MODIFIED`, and `REMOVED` sections.

**Acceptance Scenarios**:

1. **Given** a greenfield project, **When** the user invokes the greenfield workflow, **Then** the sequence guides agents through `constitution -> spec -> clarify -> plan/tasks -> build -> verify-qa -> security-release`.
2. **Given** an existing codebase, **When** the user creates a change via the brownfield workflow, **Then** a delta spec is scaffolded under `changes/<change-id>/` with `proposal.md`, `delta-spec.md` (`ADDED / MODIFIED / REMOVED`), `plan.md`, and `tasks.md`, plus an archive step that merges into living specs.
3. **Given** a `builder` agent completes tasks, **When** transitioning to review, **Then** workflow instructions explicitly require a separate `verifier-qa` session to emit `PASS` or `FAIL` before `security-release` can approve.

---

### User Story 3 - Validate, Sync & Diagnose Installed Configs (Priority: P2)

As a maintainer or team lead, I want `spec-factory validate`, `spec-factory sync`, and `spec-factory doctor` commands so that I can verify role frontmatter schemas, detect drift between `core/` and generated tool adapters, and see which AI coding tools are available locally.

**Why this priority**: Keeps the multi-tool adapters trustworthy over time and supports CI checks.

**Independent Test**: Intentionally corrupt a role's YAML frontmatter and run `spec-factory validate` (expect non-zero exit code and exact field error); run `spec-factory sync --dry-run` after editing a source template to verify drift detection; run `spec-factory doctor --json` and verify structured output.

**Acceptance Scenarios**:

1. **Given** valid core role/workflow files, **When** running `spec-factory validate`, **Then** it exits `0` and confirms schema compliance for all roles, workflows, and templates.
2. **Given** a modified or missing role field, **When** running `spec-factory validate`, **Then** it exits non-zero and prints the file path and invalid field name.
3. **Given** any local environment, **When** running `spec-factory doctor`, **Then** it reports Node version, git availability, and detected tools (`claude`, `opencode`, `codex`, `cursor`, `orca`) without crashing if tools are absent.

---

### User Story 4 - Public Bilingual Documentation & GitHub Readiness (Priority: P2)

As a new open-source user discovering `spec-factory` on GitHub, I want a crisp English `README.md` with a workflow diagram, an honest comparison table (vs BMAD-METHOD, Spec Kit, OpenSpec), a MIT license, and a complete Spanish guide under `docs/es/`.

**Why this priority**: Essential for adoption and matches the repository's language policy (English primary + Spanish guide).

**Independent Test**: Verify `README.md`, `LICENSE`, `docs/es/README.md`, and `docs/es/getting-started.md` exist, contain accurate CLI flags matching the implementation, and link cleanly without broken relative paths.

**Acceptance Scenarios**:

1. **Given** a fresh clone, **When** a developer follows `README.md` (or `docs/es/getting-started.md`), **Then** every referenced command and path works identically to the CLI output.

---

### Edge Cases

- Running `init` with `--tools all` generates all 5 adapters cleanly without duplicating shared `AGENTS.md` content.
- Running `init` with an unknown tool name exits non-zero and lists valid tool identifiers.
- Running `sync` when a generated file was manually edited warns the user and skips overwriting unless `--force` is passed.
- Running inside a non-git directory works for `init`/`validate` and reports a warning (not a fatal crash) in `doctor`.
- Windows/macOS/Linux path separators are handled via `node:path` without hardcoded slashes.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `core/` MUST contain the single source of truth for the 5 roles (`spec-architect`, `system-architect`, `builder`, `verifier-qa`, `security-release`), 2 workflows (`greenfield`, `brownfield`), constitution template, and Markdown templates (`spec.md`, `delta-spec.md`, `plan.md`, `adr.md`, `tasks.md`, `qa-report.md`, `handoff.md`, `security-checklist.md`, `perf-thresholds.md`).
- **FR-002**: Every role file MUST include YAML frontmatter validated against a strict schema (`id`, `name`, `phase`, `can_write_code`, `can_approve_own_work`, `inputs`, `outputs`, `forbidden`) and structured body sections (*Identity*, *Core Mission*, *Critical Rules*, *Handoff*). Every workflow YAML MUST support declarative `type: gate` steps (`options: [approve, reject]`, `on_reject: abort`), a Fast Lane path for small changes, and a mandatory **OWASP Security-First gate** (`Top 10:2025`, `LLM Top 10 v2.0` when AI/LLM/MCP is present, and `ASVS v5.0` verification references).
- **FR-003**: `spec-factory init` MUST support `--tools <comma-separated|all>`, `--mode <hybrid|greenfield|brownfield>`, `--dry-run`, `--force`, and `--json`. Brownfield changes MUST support `skip_specs: true` in change metadata for pure refactors, tooling, or documentation updates.
- **FR-004**: Adapters MUST exist for all 5 target tools using verified Agent Skills directory conventions:
  - `claude`: `.claude/skills/sf-*/SKILL.md`, `.claude/agents/*.md`, and managed `CLAUDE.md` block.
  - `opencode`: `.opencode/skills/sf-*/SKILL.md`, `.opencode/agents/*.md`, and managed `AGENTS.md` block.
  - `codex`: `.agents/skills/sf-*/SKILL.md` (detecting `.codex/skills` as legacy) and managed `AGENTS.md` block.
  - `cursor`: `.cursor/skills/sf-*/SKILL.md` and `.cursor/rules/spec-factory.mdc` (noting IDE reload when created).
  - `orca`: `.orca/playbooks/worktree-handoff.md` and managed `AGENTS.md` block describing parallel worktree isolation & handoffs.
  - **`builder`** enforces clean-code rules (`labs42io/clean-code-typescript`) and AAA independent tests (`goldbergyoni/javascript-testing-best-practices`).
  - **`system-architect`** captures trade-offs (`system-design-primer`) and minimal ADRs (`adr/madr`).
  - **`security-release`** enforces `security-checklist.md` (OWASP Top 10:2025, LLM Top 10 v2.0, ASVS v5.0), shift-left CI gates (`gitleaks` + `semgrep`), and `perf-thresholds.md` (`k6` smoke/load/stress/spike/soak) when services/APIs are built.
- **FR-005**: `spec-factory validate` MUST validate YAML frontmatter schemas of `core/` roles/workflows and verify generated adapter integrity.
- **FR-006**: `spec-factory sync` MUST regenerate adapter outputs from `core/` using SHA-256 content fingerprints to avoid clobbering user edits (supports `--dry-run`, `--force`, `--json`).
- **FR-007**: `spec-factory doctor` MUST inspect the local environment (Node version, git, detected harnesses) and support `--json`.
- **FR-008**: Managed blocks inside shared files (`AGENTS.md`, `CLAUDE.md`) MUST use idempotent sentinel markers (`<!-- spec-factory:start -->` ... `<!-- spec-factory:end -->`) so repeated `init`/`sync` calls produce zero duplicate content.
- **FR-009**: Repository documentation MUST include English primary docs (`README.md`, `docs/comparison.md`) and a complete Spanish guide (`docs/es/README.md`, `docs/es/getting-started.md`).

### Key Entities

- **Role Definition**: Markdown + YAML frontmatter representing one of the 5 factory agents and its permissions/handoff contract.
- **Workflow Definition**: Ordered stages and transition gates (`greenfield` or `brownfield`) referencing Role IDs and required artifacts.
- **Adapter**: Deterministic transformer that takes validated `core/` definitions and emits tool-specific files for `claude`, `opencode`, `codex`, `cursor`, or `orca`.
- **Managed Block**: Delimited section in `AGENTS.md` or `CLAUDE.md` allowing non-destructive updates alongside user instructions.
- **Delta Spec**: Brownfield change artifact under `changes/<id>/` tracking `ADDED`, `MODIFIED`, and `REMOVED` requirements.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `spec-factory init --tools all --mode hybrid` completes in under **1 second** on a typical laptop and produces deterministic, identical output on repeated runs.
- **SC-002**: 100% of `core/` roles and workflows pass `spec-factory validate` schema checks, and invalid fixtures fail with explicit error messages.
- **SC-003**: Automated unit and integration tests cover all 5 adapters, byte-for-byte deterministic output hashes, slug-collision protection, idempotent managed-block updates, `--dry-run`, conflict protection, and CLI exit codes.
- **SC-004**: Running `init` twice in the same repo produces **zero** duplicate sections in `AGENTS.md` or `CLAUDE.md`.
- **SC-005**: The v0.1 CLI works with Node.js `>=20` and can be built, tested, and linked locally with `npm` and zero external database or API keys.

## Assumptions

- Target users have Node.js `>=20` (for `npx spec-factory`) and git.
- Runtime execution of agents happens inside the user's chosen harness (Claude Code, OpenCode, Codex, Orca, or Cursor); `spec-factory` v0.1 is a lightweight framework/scaffolder/validator, **not** an LLM proxy or paid orchestrator daemon.
- Dogfooding on a real project (v0.1.x) happens before tagging `v1.0.0` publicly on GitHub.
