# Delta Spec: v0.7.0 Developer Polish & Hardening

**Change ID**: `v0-7-0-polish-and-hardening`
**Mode**: `brownfield`
**Status**: `Ready for QA`
**Owner**: `spec-architect`

## Summary
Complete the `v0.7.0` developer polish & hardening backlog from the adversarial audit plus all non-blocking follow-up notes from the `v0.6.2` independent QA report.

## ADDED Requirements
- **FR-001 (Transactional preflight in `applyPlannedFiles` / `init`):** Check all planned files for conflicts before writing any files (or creating `specs/`/`changes/` directories in `init.ts`) when `!force`, so a conflict leaves the target directory untouched.
- **FR-002 (Friendly `new-change` hint):** On non-JSON, non-conflict creation, print a concise 1-line hint pointing to `.spec-factory/templates/qa-report.md` and `.spec-factory/templates/security-checklist.md`.
- **FR-003 (CI secret scanning):** Add a dedicated `gitleaks` job to `.github/workflows/ci.yml` using SHA-pinned `gitleaks/gitleaks-action@e0c47f4f8be36e29cdc102c57e68cb5cbf0e8d1e` (`v3.0.0`), `fetch-depth: 0`, and `permissions: contents: read`.
- **FR-004 (Skip draft changes in CI gate loop):** Skip `changes/*/` directories whose `delta-spec.md` or `spec.md` explicitly declares `status: draft` (YAML frontmatter or `**Status**: \`draft\``) during the CI `check-gate` loop.

## MODIFIED Requirements
- **FR-005 (Updated `pre-commit` revs):** Bump `renderSecurityHookFiles()` pinned tags to verified releases: `gitleaks` `v8.30.1` and `semgrep/pre-commit` `v1.190.0`.
- **FR-006 (Offline `osv-scanner` error diagnostics):** When `osv-scanner` fails with unparseable output and non-0/128 exit code, include a sanitized, truncated single-line excerpt of `stderr` (max 200 chars) in the failure detail.
- **FR-007 (Windows `platform.ts` hardening from `v0.6.2` QA):**
  - `resolveNpmCliPath`: accept `env.npm_execpath` only when `path.basename(npmExecPath).toLowerCase() === "npm-cli.js"`.
  - `quoteCmdArg`: quote empty string arguments (`""`) and escape trailing backslashes before closing quotes.
  - `resolveNodeShimScript`: verify real paths via `realpathSync` (preventing symlink/junction escapes outside the allowed root) and handle drive-root `allowedRoot` separators safely.
  - `resolveExecutableOnPath`: try `PATHEXT` candidates when a command contains a dot if no exact file matches (e.g., `my.tool` -> `my.tool.exe`).
- **FR-008 (`bootstrap --apply` hint consistency):** Log `getInstallHintForPlatform(spec)` instead of `spec.installCommand` during `--apply`.
- **FR-009 (Release alignment):** Bump `package.json` to `0.7.0` and update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.

## REMOVED Requirements
- None.

## Non-Goals
- Publishing `spec-factory` to npm (`v1.0.0`).
- Modifying existing `changes/*/` historical specs or QA reports.
- Silently installing global tools (`bootstrap --apply` remains strictly opt-in per OWASP `LLM06`).

## Trust Boundaries & Risks
- **OWASP A05:2025 / A10:2025:** `quoteCmdArg`, `resolveNpmCliPath`, and `realpathSync` confinement close subtle edge cases around symlink traversal, `pnpm` confusion via `npm_execpath`, and `CommandLineToArgvW` trailing backslash parsing.
- **OWASP A08:2025:** Transactional preflight prevents half-initialized repositories on conflict; `gitleaks` CI catches leaked secrets on every push and PR.
- **OWASP A09:2025:** Truncated, control-character-stripped `stderr` improves offline diagnostics without flooding logs.
