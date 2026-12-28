# Technical Plan: v1.0.0 Public npm Release Preparation

**Change ID**: `v1-0-0-npm-release`
**Author Role**: `system-architect`

## Minimal Changes
1. **`package.json`:**
   - Bump `version` to `"1.0.0"`.
   - Add `repository`, `homepage`, `bugs`, `publishConfig: { "access": "public" }`.
   - Include `CHANGELOG.md` in `files`.
   - Add `prepublishOnly`: `"npm run typecheck && npm run build && npm test && npm run validate"`.
2. **`tsconfig.json`:**
   - Add `"newLine": "lf"` inside `compilerOptions` so emitted `dist/cli/index.js` always keeps LF shebang on Windows builds.
3. **`.github/workflows/release.yml`:**
   - Trigger on `push.tags: ["v*"]` only.
   - Least-privilege `permissions: { contents: read, id-token: write }`.
   - SHA-pinned `actions/checkout` and `actions/setup-node` (Node `22`, `registry-url: "https://registry.npmjs.org"`).
   - Verify `GITHUB_REF_NAME` matches `v<package.json.version>` (fail closed on mismatch).
   - Run `npm ci`, `typecheck`, `build`, `npm test`, `npm audit --omit=dev`, `npm run validate`, and `npm publish --provenance --access public`.
4. **`tests/integration/v100.test.ts`:**
   - Validate release metadata, LF shebang, `files` allowlist hygiene, and `release.yml` security guards.
5. **Docs:**
   - Update `CHANGELOG.md`, `README.md` (`version-1.0.0`, `v1.0` roadmap checked, `npx spec-factory` primary with GitHub fallback note), and `docs/es/README.md`.
6. **Real Tarball Verification:**
   - Run `npm pack --dry-run` and install the generated `.tgz` into a temp directory to confirm `spec-factory --version`, `spec-factory validate`, and `spec-factory doctor` work cleanly outside the repo (then delete the temp `.tgz` and dir).

## Trade-offs
| Option | Pros | Cons | Decision |
| :--- | :--- | :--- | :--- |
| Tag-triggered `release.yml` with `--provenance` | Signed supply-chain provenance on npmjs.com; zero local token risk | Requires npm `NPM_TOKEN` secret or Trusted Publishing configured once | **Selected** |
| Hardcode third-party GH Release action | Auto-creates GH Release | Extra external action surface | Rejected (use `gh release create` instead) |
| Publish directly from agent | Zero manual steps | Blocked (`ENEEDAUTH`); should require user's npm auth/2FA | Rejected |
