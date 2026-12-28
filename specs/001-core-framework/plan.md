# Implementation Plan: Spec Factory v0.1 Core Framework & CLI

**Branch**: `001-core-framework` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-core-framework/spec.md`

## Summary

Build `spec-factory` v0.1 as a zero-lock-in, TypeScript-based (`npx`) CLI that turns a single plain-Markdown/YAML source of truth (`core/`) into synchronized, lightweight multi-agent workflows for **Claude Code**, **OpenCode**, **Codex**, **Orca**, and **Cursor**. Supports both greenfield (full spec) and brownfield (delta spec `ADDED / MODIFIED / REMOVED`) flows across **5 core roles** with strict *Author != Reviewer* gating.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js `>=20` (ESM, strict mode)

**Primary Dependencies**: Minimal runtime dependencies — `commander` (CLI parsing), `yaml` (YAML frontmatter parsing), `zod` (schema validation). Built-in `node:fs`, `node:path`, `node:child_process`, `node:test` / `vitest` for testing.

**Storage**: Plain UTF-8 Markdown & YAML files in git (`core/`, `.spec-factory/`, `specs/`, `changes/`). No database.

**Testing**: `vitest` (fast TS native unit + integration tests using temporary directories).

**Target Platform**: macOS, Linux, Windows (cross-platform via `node:path`).

**Project Type**: CLI tool + template/framework package publishable to npm (`npx spec-factory`).

**Performance Goals**: `spec-factory init --tools all --mode hybrid` completes in `<1s` locally.

**Constraints**: Minimal dependency footprint, idempotent file writes, never silently overwrite user customizations, offline-capable, `README.md` in English + Spanish guide in `docs/es/`.

**Scale/Scope**: v0.1 covers 5 roles, 2 workflows, 5 templates, 5 adapters, 4 CLI commands (`init`, `sync`, `validate`, `doctor`).

## Constitution Check

*GATE: Must pass before implementation.*

- [x] **I. Single Source of Truth**: All adapters render from `core/`; no duplicated role prose maintained per tool.
- [x] **II. Hybrid by Design**: Both `greenfield` and `brownfield` (delta spec) workflows are first-class in `core/workflows/` and `core/templates/`.
- [x] **III. Author != Reviewer**: Role schemas enforce `can_approve_own_work: false` for `builder` and separate session requirement in `verifier-qa`.
- [x] **IV. Low Friction**: Strictly 5 core roles and 4 CLI commands for v0.1.
- [x] **V. Zero Lock-In**: Pure Markdown/YAML, no API keys or cloud services.
- [x] **VI. Test-First & Deterministic CLI**: `--dry-run`, `--json`, deterministic exit codes, and `vitest` tests planned per module.

## Project Structure

### Documentation (this feature)

```text
specs/001-core-framework/
├── research.md          # Phase 0: Direct analysis of BMAD v7, OpenSpec v2.4.2, Spec Kit 1.5.2
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
└── tasks.md             # Ordered, independently testable task list
```

### Source Code (repository root)

```text
spec-factory/
├── .specify/                     # Spec Kit used to plan spec-factory itself
├── .claude/                      # Spec Kit Claude skills for planning
├── specs/001-core-framework/     # Current Spec Kit planning artifacts
├── core/                         # Single source of truth (shipped in npm pkg)
│   ├── roles/
│   │   ├── spec-architect.md
│   │   ├── system-architect.md
│   │   ├── builder.md
│   │   ├── verifier-qa.md
│   │   └── security-release.md
│   ├── workflows/
│   │   ├── greenfield.md
│   │   └── brownfield.md
│   └── templates/
│       ├── constitution.md
│       ├── spec.md
│       ├── delta-spec.md
│       ├── plan.md
│       ├── tasks.md
│       └── qa-report.md
├── src/
│   ├── cli/
│   │   ├── index.ts              # CLI entrypoint (commander)
│   │   └── commands/
│   │       ├── init.ts
│   │       ├── sync.ts
│   │       ├── validate.ts
│   │       └── doctor.ts
│   ├── core/
│   │   ├── schemas.ts            # Zod schemas for roles & workflows
│   │   ├── parser.ts             # Markdown frontmatter parser
│   │   └── loader.ts             # Loads & validates core/ definitions
│   ├── adapters/
│   │   ├── types.ts              # Adapter interface & PlannedFile type
│   │   ├── claude.ts
│   │   ├── opencode.ts
│   │   ├── codex.ts
│   │   ├── cursor.ts
│   │   ├── orca.ts
│   │   └── index.ts              # Registry for all 5 adapters
│   └── fs/
│       ├── fingerprint.ts        # SHA-256 fingerprint tracking for safe sync
│       ├── managed-block.ts      # Idempotent marker block updater
│       └── writer.ts             # Dry-run, conflict detection, safe writes
├── tests/
│   ├── unit/
│   │   ├── parser-schemas.test.ts
│   │   └── managed-block.test.ts
│   └── integration/
│       ├── adapters.test.ts
│       └── cli.test.ts
├── docs/
│   ├── comparison.md             # Honest comparison vs BMAD / Spec Kit / OpenSpec
│   └── es/
│       ├── README.md             # Spanish overview
│       └── getting-started.md    # Spanish quickstart guide
├── package.json
├── tsconfig.json
├── README.md
└── LICENSE
```

**Structure Decision**: Single TypeScript package (`src/` + `core/` + `tests/` + `docs/`). Keeping `core/` at the root makes roles/workflows readable directly on GitHub and bundled cleanly into the npm package via `"files": ["dist", "core", "README.md", "LICENSE"]`.

## Complexity Tracking

No Constitution violations. Zero extra packages or monorepo overhead needed for v0.1.
