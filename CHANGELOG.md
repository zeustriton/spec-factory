# Changelog

All notable changes to `spec-factory` are documented here.

## [1.2.0] - 2026-12-28
### Added
- **Core-first dependency profiles (`doctor --profile core | security | full`):**
  - `core`: checks only required runtime (`node`, `git`), local workspace engine artifacts, and `.NET / C#` diagnostics when detected — zero noisy warnings for optional tools.
  - `security`: `core` plus security scanners (`gitleaks`, `semgrep`, `pre-commit`, `osv-scanner`, `trivy`).
  - `full`: default profile keeping full backwards compatibility across all groups.
  - Always prints a concise `Core runtime` summary confirming `0 external tools required` when `node` and `git` are ready.
- **Native `.NET / C#` & Windows diagnostics (`src/core/dotnet.ts`):**
  - Added `parseDotnetVulnerabilitiesJson`, `parseTasklistPids`, `checkWindowsOrphanMcpProcesses` (strictly read-only `tasklist`, `shell: false`, never auto-kills processes per `LLM06`), and `runDotnetVulnScan`.
  - `doctor` detects `dotnet`, optional `csharp-ls` (Roslyn LSP companion), and read-only Windows `cbm-orphans` PIDs with manual cleanup guidance (`Stop-Process -Name codebase-memory-mcp`).
  - `check-gate` runs native **`dotnet-vuln`** (`dotnet list package --vulnerable --include-transitive --format json`) automatically on `.NET` projects when audit is enabled, failing closed on Critical/High vulnerabilities, non-zero exit codes, or empty/invalid JSON (with sanitized truncated `stderr`).
- **Updated `.NET` guide:** documented `csharp-ls`, `dotnet list package --vulnerable --include-transitive`, and `spec-factory doctor --profile core` in `core/templates/codebase-memory-guide.md` (synced to `.spec-factory/templates/`).

## [1.1.0] - 2026-12-28
### Added
- **Zero-friction risk tiers (`--tier trivial | standard | critical`):**
  - `new-change <slug> --tier trivial` scaffolds only `delta-spec.md` (`tier: trivial`, `skip_specs: true`) and a concise `handoff.md` (no unnecessary ceremony for docs/typos).
  - `check-gate` auto-detects `tier:` from frontmatter (or accepts `--tier`).
  - **Fail-closed anti-downgrade guard (`tier-safety`):** blocks `tier: trivial` whenever git status includes non-doc/sensitive files (allowlist-only doc/asset extensions, blocking `.github/`, `src/`, `auth/`, `crypto/`, `security/`, `.env`, `package.json`, `package-lock.json`, `tsconfig.json`, and rename sources).
- **Traceability & executable evidence:**
  - `--strict-trace` (automatic on `tier: critical`) requires every `FR-xxx` requirement in `spec.md`/`delta-spec.md` to appear in `qa-report.md`.
  - `tier: critical` requires explicit verification evidence in `qa-report.md`.
  - Caller-supplied `--verify-cmd <cmd>` executes with strict whitespace tokenization and `shell: false` (never parsed from untrusted markdown).
  - Honest scope disclaimer added to `check-gate` output (`Note:` text / `disclaimer` JSON).

## [1.0.0] - 2026-12-28
### Added
- **Public npm release preparation:** complete `package.json` metadata (`repository`, `homepage`, `bugs`, `publishConfig.access: "public"`, `CHANGELOG.md` in `files`), `prepublishOnly` verification script, and `"newLine": "lf"` in `tsconfig.json` to guarantee cross-OS LF shebang in `dist/cli/index.js`.
- **Automated provenance publish workflow (`.github/workflows/release.yml`):** triggered strictly on `v*` tags with least-privilege permissions (`contents: read`, `id-token: write`), SHA-pinned actions, tag/version equality guard, `npm audit --omit=dev`, and `npm publish --provenance --access public`.
- **Release hygiene tests (`tests/integration/v100.test.ts`):** validates package metadata, LF shebang, `files` allowlist, and `release.yml` security guards.

## [0.8.0] - 2026-12-28
### Added
- **On-demand UX workflow (Slice 1):**
  - Added `core/templates/ux-spec.md` (12th template — user journeys, IA, `loading`/`empty`/`error`/`success` matrix, WCAG 2.2 AA checklist, responsive breakpoints, QA criteria) with zero always-on token cost in `AGENTS.md` / `CLAUDE.md`.
  - Added `--with-ux` flag on `spec-factory new-change <slug>`.
  - Added conditional `ux-states`, `ux-a11y`, and placeholder checks in `check-gate` when `ux-spec.md` exists.
- **Real engine bridges (Slice 2):**
  - Added `src/engines/bridges.ts` (`ENGINE_ACTION_ALLOWLIST`, `detectWorkspaceEngines`, `resolveSafeWorkspaceFile` with `realpathSync` confinement).
  - Added `spec-factory ux <slug>` (scaffold from template or safely import via `--import` / `--from-bmad` from `_bmad-output/`).
  - Added `spec-factory archive <slug>` (gate-enforced archive with zero `--skip-gate` bypass; merges delta specs into `specs/<slug>.md` and moves to `changes/archive/<YYYY-MM-DD>-<slug>/`, or delegates to `openspec archive <slug> --yes` when an OpenSpec change is present).
  - Added `spec-factory engine run <engine> <action> [args...]` with allowlisted actions verified against `openspec 1.11.0` and `specify 0.16.5.dev0` (no invented `bmad-method` flags).
- **Honest capability visibility in `doctor` (Slice 3):**
  - Added `integrationMode` (`bridged` vs `passthrough`) and `capabilities` metadata to `UPSTREAM_ENGINES`.
  - Added `Workspace Engine Artifacts` section in `doctor` detecting `openspec/`, `.specify/` + `speckit-*` skills, and `_bmad/` / `_bmad-output/` UX artifacts.

## [0.7.0] - 2026-12-28
### Added
- **Transactional conflict preflight (`src/fs/writer.ts`, `src/cli/commands/init.ts`):** detects every file conflict before writing any file or creating `specs/` / `changes/` directories when `!force`.
- **Friendly `new-change` hint (`src/cli/commands/new-change.ts`):** prints a 1-line reminder pointing to `.spec-factory/templates/qa-report.md` and `security-checklist.md`.
- **CI secret scanning & draft skipping (`.github/workflows/ci.yml`):** added a dedicated SHA-pinned `gitleaks/gitleaks-action@v3.0.0` job (`fetch-depth: 0`, `permissions: contents: read`) and skipped `status: draft` changes in the `check-gate` loop.

### Fixed
- **Updated `pre-commit` revs (`src/adapters/render.ts`):** bumped pinned tags to `gitleaks v8.30.1` and `semgrep/pre-commit v1.190.0`.
- **Offline `osv-scanner` diagnostics (`src/cli/commands/check-gate.ts`):** surfaces a sanitized, truncated single-line `stderr` excerpt (max 200 chars) on unparseable non-0/128 failures.
- **Windows `platform.ts` hardening (`v0.6.2` QA follow-ups):**
  - `resolveNpmCliPath` requires `npm-cli.js` basename (prevents `pnpm.cjs` confusion via `env.npm_execpath`).
  - `quoteCmdArg` quotes empty string args (`""`) and escapes trailing backslashes before closing quotes.
  - `resolveNodeShimScript` confines symlinks/junctions via `realpathSync` and handles drive-root prefixes safely.
  - `resolveExecutableOnPath` tries `PATHEXT` candidates for dotted extensionless command names (e.g., `my.tool`).
- **`bootstrap --apply` log consistency (`src/cli/commands/bootstrap.ts`):** prints `getInstallHintForPlatform(spec)`.

## [0.6.2] - 2026-12-28
### Added
- **Cross-platform process helper (`src/core/platform.ts`):** safe Windows `.cmd`/`.bat` and `npm` execution with `shell: false` (invokes `process.execPath` directly for `npm-cli.js` and npm-generated JS shims; rejects unsafe `cmd.exe` metacharacters before any `ComSpec` fallback).
- **OS-aware install hints (`src/core/engines.ts`):** added `installHints` (`macos`, `linux`, `windows`) and `getInstallHintForPlatform()` for `SECURITY_SCANNERS` and `MCP_TOOLS`, surfaced by `doctor`.
- **Windows CI matrix (`.github/workflows/ci.yml`):** expanded verification to `ubuntu-latest` and `windows-latest` across Node `20` and `22` (`shell: bash` for the `changes/*/` gate loop).

### Fixed
- **Windows CRLF drift in `validate` & `sync`:** normalized `\r\n` → `\n` in `sha256()` (`src/fs/fingerprint.ts`) and managed-block equality checks (`src/fs/writer.ts`) so repos checked out with `core.autocrlf=true` no longer fail drift checks.
- **CLI subprocess execution on Windows:** routed `check-gate.ts`, `bootstrap.ts`, `delegate.ts`, and `doctor.ts` through `spawnCrossPlatform` so `npm audit` and npm-installed CLIs (`openspec`, `bmad-method`) run reliably without `ENOENT` or `shell: true`.
- **`MCP_TOOLS` metadata hygiene:** made `ExternalToolSpec.installArgs` optional, removed misleading `npm install -g codebase-memory-mcp` args, and removed `--version` from `semgrep-mcp` `installArgs`.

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
