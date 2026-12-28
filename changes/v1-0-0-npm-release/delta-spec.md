# Delta Spec: v1.0.0 Public npm Release Preparation

**Change ID**: `v1-0-0-npm-release`
**Mode**: `brownfield`
**Status**: `Ready for QA`
**Owner**: `spec-architect`

## Summary
Prepare `spec-factory` for its first public npm release (`v1.0.0`) with complete package metadata, `prepublishOnly` safety checks, clean tarball contents (verified via `npm pack` + isolated temp install), LF-enforced `tsconfig.json` output (safe shebang on Linux/macOS), an opt-in tag-triggered `.github/workflows/release.yml` workflow with npm provenance (`id-token: write`), and updated bilingual release documentation.

## ADDED Requirements
- **FR-001 (npm package metadata):** Add `repository`, `homepage`, `bugs`, and `publishConfig: { "access": "public" }` to `package.json`, plus `CHANGELOG.md` in `files`.
- **FR-002 (`prepublishOnly` & `prepack` safety):** Add `prepublishOnly` running `npm run typecheck && npm run build && npm test && npm run validate` and ensure `tsc` emits LF line endings (`"newLine": "lf"` in `tsconfig.json`) so `dist/cli/index.js` always starts with LF `#!/usr/bin/env node\n`.
- **FR-003 (Automated npm publish workflow):** Add `.github/workflows/release.yml` triggered on `v*` tags only (`permissions: contents: read, id-token: write`), using SHA-pinned actions, verifying `GITHUB_REF_NAME === "v" + package.json.version`, running full checks + `npm audit --omit=dev`, and publishing via `npm publish --provenance --access public`.
- **FR-004 (Tarball smoke test):** Add `tests/integration/v100.test.ts` verifying `package.json` release metadata (`1.0.0`, `repository`, `homepage`, `bugs`, `publishConfig.access`, `prepublishOnly`), LF shebang in `dist/cli/index.js`, `release.yml` tag-match guard & SHA-pinned actions, and clean `files` allowlist (no `changes/`, `tests/`, `.spec-factory/`, or `HANDOFF.md`).

## MODIFIED Requirements
- **FR-005 (Release alignment):** Bump `package.json` to `1.0.0` and update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.

## REMOVED Requirements
- None.

## Non-Goals
- Running `npm publish` without the user authenticating to npmjs.com (`npm whoami` returned `ENEEDAUTH`).
- Adding any new runtime or dev dependencies.

## Trust Boundaries & Risks
- **OWASP A03:2025 (Supply Chain):** `files` allowlist strictly excludes tests, local configs, `changes/`, and secrets; `release.yml` uses least-privilege permissions (`contents: read`, `id-token: write`), SHA-pinned actions, tag/version equality check, and npm provenance.
- **OWASP A08:2025 (Integrity):** `prepublishOnly` prevents publishing stale or failing builds; `"newLine": "lf"` ensures cross-OS executable shebang integrity.
- **OWASP LLM06 (No silent external publish):** Does not store or solicit npm tokens in the repo or publish automatically without user authentication.
