# Technical Plan: v1.1.0 Zero-Friction Tiers & Executable Evidence

**Change ID**: `v1-1-0-tiers-and-traceability`
**Author Role**: `system-architect`

## Minimal Changes
1. **`src/cli/commands/new-change.ts`:**
   - Export `ChangeTier = "trivial" | "standard" | "critical"` and `parseChangeTier(raw)`.
   - Add `tier?: string` option (default `"standard"`).
   - For `"trivial"`, write only `delta-spec.md` (`tier: trivial`, `skip_specs: true`) and a concise 5-line `handoff.md`.
   - For `"standard"` / `"critical"`, keep the 4-file scaffold (injecting `tier: critical` when `"critical"`, and `withUx` unchanged).
2. **`src/cli/commands/check-gate.ts`:**
   - Export `parseTierFromFrontmatter`, `collectUnsafeTrivialFiles`, `extractRequirementIds`, `tokenizeVerifyCommand`.
   - Add `tier?: ChangeTier`, `strictTrace?: boolean`, `verifyCmd?: string`, `changedFiles?: string[]` to `evaluateGate` / `CheckGateOptions`.
   - Enforce `tier-safety` on `trivial` (allowlist only safe docs/media/text extensions: `.md`, `.markdown`, `.txt`, `.rst`, `.svg`, `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.ico` — **and** reject sensitive basenames/paths containing `auth`, `security`, `crypto`, `secret`, `.env`, `.github/`, `package.json`, `package-lock.json`, `src/`). Wait: allowlist-first is way stronger than denylist! Any file NOT matching a safe doc/asset extension (outside `targetDir`) OR matching `.github/` / sensitive path fails `tier-safety`.
   - Enforce `traceability` when `strictTrace || tier === "critical"` (unless `skip_specs: true`).
   - Enforce `qa-evidence` on `tier === "critical"` (`qa-report.md` must mention `Verification Evidence` / `exit code` / `Exit Code` / `tests passed` / `npm test` / `dotnet test` / `pytest`).
   - Execute `--verify-cmd` via strict tokenizer + `spawnCrossPlatform` (`shell: false`, 120s timeout).
   - Include honest `disclaimer` string in JSON and 1-line note in text output.
3. **`src/cli/index.ts`:**
   - Wire `--tier <tier>` on `new-change` and `check-gate`, plus `--strict-trace` and `--verify-cmd <cmd>` on `check-gate`.
4. **`tests/integration/v110.test.ts`:**
   - Full AAA tests for `trivial` scaffold & gate, anti-downgrade blocking code/CI/deps/`.env`, `critical` tier enforcing `traceability` & `qa-evidence`, `--strict-trace`, safe `--verify-cmd` execution and metacharacter rejection, and honest disclaimer.
5. **Docs & Release Alignment:**
   - Bump `package.json` to `1.1.0`, update `CHANGELOG.md`, `README.md`, `docs/es/README.md`.

## Trade-offs
| Option | Pros | Cons | Decision |
| :--- | :--- | :--- | :--- |
| Allowlist safe doc/asset extensions for `tier: trivial` | Fail-closed; blocks unknown config/script/binary extensions automatically | Rare non-doc trivial edits use `standard` | **Selected** |
| Read `verify_cmd` from `delta-spec.md` | Zero CLI flag typing | Arbitrary command execution from untrusted PR markdown (`A05`/`LLM06`) | Rejected |
| Explicit `--verify-cmd` with `shell: false` tokenizer | Safe, deterministic, CI-friendly | Simple single-command invocations only (no pipes/&&) | **Selected** |
| Default `tier: standard` + opt-in `--strict-trace` | 100% backwards-compatible with existing `changes/*/` | Historical changes stay green | **Selected** |
