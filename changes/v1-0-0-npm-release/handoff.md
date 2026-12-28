# Session Handoff

**Change / Feature**: `v1-0-0-npm-release`
**From Role**: `builder`
**Builder Session**: `e268314a-221a-4396-bd7d-13856a481e0b`
**To Role**: `verifier-qa` (fresh session required)
**Branch / Worktree**: `release/v1-0-0`
**Status**: `Ready for QA`

## Summary of Changes
- `package.json` — bumped to `1.0.0`, added `repository`, `homepage`, `bugs`, `publishConfig: { "access": "public" }`, `CHANGELOG.md` in `files`, and `prepublishOnly` script (`npm run typecheck && npm run build && npm test && npm run validate`).
- `tsconfig.json` — added `"newLine": "lf"` to guarantee LF shebang in `dist/cli/index.js` on all OSes.
- `.github/workflows/release.yml` — tag-triggered (`v*`) publish workflow with `permissions: contents: read, id-token: write`, SHA-pinned actions, `GITHUB_REF_NAME === v<package.json.version>` fail-closed guard, `npm ci`, full verification, `npm audit --omit=dev`, and `npm publish --provenance --access public`.
- `tests/integration/v100.test.ts` — 4 AAA tests covering npm metadata, `files` allowlist hygiene, LF shebang, and `release.yml` security guards.
- `CHANGELOG.md`, `README.md` (`version-1.0.0`, `tests-85%20passing`, `npx spec-factory@latest` primary + GitHub fallback, `v1.0.0` roadmap checked, fixed Quick Start code fence), `docs/es/README.md`.
- Tarball smoke test verified: `spec-factory-1.0.0.tgz` (`71.8 kB`, `113` files) installed into an isolated temp consumer directory ran `spec-factory --version` (`1.0.0`) and `spec-factory validate` (`5 roles, 2 workflows, 12 templates`).

## Exact Next Step
In a fresh `sf-verifier-qa` session, independently audit `package.json`, `tsconfig.json`, `.github/workflows/release.yml`, `tests/integration/v100.test.ts`, `README.md` (confirm code fences balanced and install honesty), `npm pack --dry-run` (confirm zero leaks/private files in tarball), run `npm run typecheck && npm run build && npm test && node dist/cli/index.js validate && npm audit --omit=dev && gitleaks`, and write `changes/v1-0-0-npm-release/qa-report.md` with your distinct `**Reviewer Session**:` UUID and explicit verdict `**Verdict**: \`PASS\`` or `**Verdict**: \`FAIL\``.
