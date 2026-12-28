---
description: "Task list for Spec Factory v0.1 Core Framework & CLI"
---

# Tasks: Spec Factory v0.1 Core Framework & CLI

**Input**: Design documents from `specs/001-core-framework/`
**Prerequisites**: `plan.md` (required), `spec.md` (required)

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Maps task to user story (`US1`, `US2`, `US3`, `US4`)

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Initialize `package.json`, `tsconfig.json`, `.gitignore`, and `LICENSE` (MIT) in repo root with ESM TypeScript config, Node `>=20`, `commander`, `yaml`, `zod`, and `vitest`.
- [x] T002 [P] Create directory structure (`core/roles`, `core/workflows`, `core/templates`, `src/cli/commands`, `src/core`, `src/adapters`, `src/fs`, `tests/unit`, `tests/integration`, `docs/es`).

---

## Phase 2: Foundational Core & Schemas (Blocking Prerequisites)

- [x] T003 [US2] Define Zod schemas for `RoleFrontmatter` (including `can_approve_own_work`) and `WorkflowFrontmatter` in `src/core/schemas.ts`.
- [x] T004 [US2] Implement Markdown frontmatter parser and core loader in `src/core/parser.ts` and `src/core/loader.ts`.
- [x] T005 [P] [US1] Implement idempotent managed-block helper (`<!-- spec-factory:start -->` ... `<!-- spec-factory:end -->`) in `src/fs/managed-block.ts` and SHA-256 fingerprint helper in `src/fs/fingerprint.ts`.
- [x] T006 [P] [US1] Implement safe file writer supporting `--dry-run`, `--force`, and conflict reporting in `src/fs/writer.ts`.
- [x] T007 [P] [US1] Write unit tests for `src/core/parser.ts`, `src/core/schemas.ts`, and `src/fs/managed-block.ts` in `tests/unit/`.

**Checkpoint**: Schemas, loader, managed-block helper, and safe writer pass unit tests.

---

## Phase 3: User Story 2 — Core Roles, Hybrid Workflows & Templates (Priority: P1) 🎯 Core Content

- [x] T008 [P] [US2] Author the 5 core role files in `core/roles/`: `spec-architect.md`, `system-architect.md`, `builder.md`, `verifier-qa.md`, `security-release.md`.
- [x] T009 [P] [US2] Author hybrid workflows in `core/workflows/greenfield.md` and `core/workflows/brownfield.md` enforcing *Author != Reviewer* and QA `PASS/FAIL` gate.
- [x] T010 [P] [US2] Author templates in `core/templates/`: `constitution.md`, `spec.md`, `delta-spec.md` (`ADDED / MODIFIED / REMOVED`, `WHEN/THEN`), `plan.md` (with trade-offs table), `adr.md` (minimal MADR), `tasks.md`, `qa-report.md` (AAA + test effectiveness), `handoff.md` (git-backed session handoff), `security-checklist.md` (OWASP Top 10:2025 + LLM Top 10 v2.0 + ASVS v5.0 + `gitleaks`/`semgrep`), and `perf-thresholds.md` (`k6` smoke/load/stress/spike/soak).

**Checkpoint**: All `core/` assets exist and pass schema validation.

---

## Phase 4: User Story 1 — Multi-Tool Adapters & `init` Command (Priority: P1) 🎯 MVP

- [x] T011 [US1] Define `Adapter` interface and `PlannedFile` type in `src/adapters/types.ts`.
- [x] T012 [P] [US1] Implement `claude` adapter in `src/adapters/claude.ts` (`.claude/skills/sf-*/SKILL.md`, `.claude/agents/`, `CLAUDE.md` block).
- [x] T013 [P] [US1] Implement `opencode` adapter in `src/adapters/opencode.ts` (`.opencode/skills/sf-*/SKILL.md`, `.opencode/agents/`, `AGENTS.md` block).
- [x] T014 [P] [US1] Implement `codex` adapter in `src/adapters/codex.ts` (`.agents/skills/sf-*/SKILL.md`, detecting `.codex/skills` as legacy, `AGENTS.md` block).
- [x] T015 [P] [US1] Implement `cursor` adapter in `src/adapters/cursor.ts` (`.cursor/skills/sf-*/SKILL.md`, `.cursor/rules/spec-factory.mdc`, IDE reload note).
- [x] T016 [P] [US1] Implement `orca` adapter in `src/adapters/orca.ts` (`.orca/playbooks/worktree-handoff.md`, `AGENTS.md` block).
- [x] T017 [US1] Register all 5 adapters in `src/adapters/index.ts` and implement `spec-factory init` in `src/cli/commands/init.ts` (`--tools`, `--mode`, `--dry-run`, `--force`, `--json`).
- [x] T018 [US1] Wire CLI entrypoint `src/cli/index.ts` with `bin` entry in `package.json`.
- [x] T019 [US1] Write adapter & `init` integration tests (empty dir, existing `AGENTS.md`, idempotency, deterministic SHA-256 outputs, slug-collision checks, `--dry-run`, unknown tool) in `tests/integration/adapters.test.ts`.

**Checkpoint**: `spec-factory init` works deterministically across all 5 tools.

---

## Phase 5: User Story 3 — `validate`, `sync`, and `doctor` Commands (Priority: P2)

- [x] T020 [P] [US3] Implement `spec-factory validate` in `src/cli/commands/validate.ts`.
- [x] T021 [P] [US3] Implement `spec-factory sync` in `src/cli/commands/sync.ts`.
- [x] T022 [P] [US3] Implement `spec-factory doctor` in `src/cli/commands/doctor.ts` (Node version, git, local tool detection, `--json`).
- [x] T023 [US3] Write CLI integration tests covering exit codes, invalid YAML errors, drift detection, and `--json` output in `tests/integration/cli.test.ts`.

**Checkpoint**: Full CLI surface (`init`, `sync`, `validate`, `doctor`) verified.

---

## Phase 6: User Story 4 — Public Bilingual Documentation & Polish (Priority: P2)

- [x] T024 [P] [US4] Write English `README.md` (vision, Mermaid hybrid diagram, quickstart, CLI reference, roadmap).
- [x] T025 [P] [US4] Write `docs/comparison.md` (honest comparison vs BMAD-METHOD, Spec Kit, and OpenSpec).
- [x] T026 [P] [US4] Write Spanish guide in `docs/es/README.md` and `docs/es/getting-started.md`.
- [x] T027 [US4] Run `npm run build`, `npm test`, and `node dist/cli/index.js validate` + smoke-test `init --tools all --dry-run` on a temp directory.

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 (blocking) → Phase 3 & Phase 4 (MVP) → Phase 5 → Phase 6.
- Within Phase 3, T008–T010 can run in parallel.
- Within Phase 4, T012–T016 (the 5 adapters) can run in parallel after T011.
- Within Phase 5, T020–T022 can run in parallel.
- Within Phase 6, T024–T026 can run in parallel.
