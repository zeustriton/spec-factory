# Changelog

All notable changes to `spec-factory` are documented here.

## [0.6.1] - 2026-12-28
### Fixed
- **CI green:** tracked `.spec-factory/templates/handoff.md` and expanded CI matrix to Node `20` & `22` (plus `npm audit --omit=dev`).
- **README badges & install docs:** fixed unescaped `>` in `alt="Node >=20"` (now `Node 20+`) and replaced premature `npx spec-factory` instructions with local/GitHub install steps.
- **`check-gate` integrity:** anchored `PASS` / `APPROVED` verdict regexes to end-of-line (rejecting unfilled `PASS | FAIL` / `APPROVED | BLOCKED` templates), added unchecked `- [ ]` detection in `security-checklist.md`, added `**Builder Session**:` comparison for true `Author != Reviewer` enforcement, and expanded placeholder checks.
- **Managed-block hashing:** `writer.ts` and `validate.ts` now hash only the `<!-- spec-factory:start/end -->` block inside `AGENTS.md` / `CLAUDE.md` so user-authored rules outside the markers no longer trigger drift.
- **`sync --with-hooks`:** persisted optional `withHooks: true` in `manifest.json` so `sync` preserves security hook files.
- **`delegate` flag passthrough:** enabled `enablePositionalOptions()` + `passThroughOptions()` so `spec-factory delegate specify --version` forwards `--version` directly.
- **`managed-block.ts`:** used replacer callback `() => block` to avoid `$` replacement hazards.
- **`.semgrepignore`:** added `.NET` (`bin/`, `obj/`) and Python (`__pycache__/`, `.venv/`) ignore entries.

## [0.6.0] - 2026-12-28
### Added
- **Automatic `.NET / C#` stack detection** (`detectDotnetProject()` in `src/adapters/render.ts`) across all 5 adapters (`claude`, `opencode`, `codex`, `cursor`, `orca`). Repos with `*.sln`, `*.slnx`, or `*.csproj` receive a concise 4-line inline `codebase-memory-mcp` caveat block in `AGENTS.md` / `CLAUDE.md` / `spec-factory.mdc`; non-.NET repos receive **zero extra tokens**.
- **Multi-ecosystem `osv-scanner` check** in `spec-factory check-gate` (runs with `shell: false` when `osv-scanner` is on `PATH`; skips cleanly otherwise).
- `CHANGELOG.md` and updated public `README.md` / `docs/es/README.md` reflecting `v0.1`–`v0.6`.

### Fixed
- `check-gate` now accepts both `**Reviewer Session**:` and `**Reviewer Session ID**:` labels in `qa-report.md`.
- Package version aligned with release history (`0.1.0` → `0.6.0`).

## [0.5.1] - 2026-12-28
### Added
- On-demand `core/templates/codebase-memory-guide.md` documenting default `codebase-memory-mcp` token-efficiency usage and the 3 documented `.NET / C#` limitations (no Roslyn semantics, `search_code` timeouts on large C# files, memory growth / Windows orphaned processes) with `dotnet build` / Roslyn fallbacks.
- Concise `codebase-memory-mcp` reminders in `builder.md` and `spec-architect.md`.

## [0.5.0] - 2026-12-28
### Added
- `--with-hooks` flag on `spec-factory init` scaffolding `.pre-commit-config.yaml` (`gitleaks` + `semgrep --config=p/owasp-top-ten`), safe `.gitleaks.toml` (no blind `tests/` ignore), and `.semgrepignore`.
- Expanded tool registry (`semgrep-mcp`, `pre-commit`, `osv-scanner`, `trivy`).
- Ultra-compact `renderManagedGuide()` (10 lines for non-.NET repos) for low per-turn token usage.
- Concise `OWASP API Security Top 10` and `OWASP AISVS` checks in `security-checklist.md`.

## [0.4.0] - 2026-12-28
### Added
- Upstream SDD orchestrator (`bootstrap`, `delegate`, grouped `doctor`) for `specify`, `openspec`, and `bmad-method`, plus `codebase-memory-mcp` detection.
- Strict allowlist and `shell: false` execution in `delegate`; `bootstrap --apply` remains opt-in (`LLM06`).

## [0.3.0] - 2026-12-28
### Added
- Evidence-based `check-gate` checks (`spec-contract`, `no-placeholders`, live `npm audit --omit=dev --json`, `qa-independence`).
- Upgraded `zod` to `^4.6.7` (0 runtime vulnerabilities).
- `validate` skips user-edited `.spec-factory/constitution.md`.

## [0.2.0] - 2026-12-28
### Added
- `spec-factory new-change <slug>` brownfield scaffolding command.
- Mechanical `spec-factory check-gate <path>` command.
- SHA-pinned GitHub Actions CI workflow (`.github/workflows/ci.yml`).

## [0.1.0] - 2026-12-27
### Added
- Initial release: core YAML/Markdown schema, 5 roles, 2 hybrid workflows, 10 templates, 5 adapters (`claude`, `opencode`, `codex`, `cursor`, `orca`), `init`/`sync`/`validate`/`doctor`, bilingual docs, and 21 tests.
