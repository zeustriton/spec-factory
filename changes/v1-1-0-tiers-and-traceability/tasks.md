# Tasks: v1.1.0 Zero-Friction Tiers & Executable Evidence

**Change ID**: `v1-1-0-tiers-and-traceability`

## Task Groups
- [x] Add `ChangeTier` and `--tier <trivial|standard|critical>` support to `src/cli/commands/new-change.ts` (including `"skipSpecs": true` in JSON for `trivial`).
- [x] Implement tier-aware checks (`tier-safety` with `-uall`, `--no-renames`, governance `.md` blocklist, committed diff check, frontmatter-scoped `skip_specs: true`, `traceability` word-boundary regex, `qa-evidence`, safe `--verify-cmd`, honest disclaimer) in `src/cli/commands/check-gate.ts`.
- [x] Wire `--tier`, `--strict-trace`, and `--verify-cmd` flags in `src/cli/index.ts`.
- [x] Add `tests/integration/v110.test.ts` (9 AAA tests incl. real git repo & rename bypass regressions).
- [x] Bump `package.json` to `1.1.0` and update `CHANGELOG.md`, `README.md`, and `docs/es/README.md`.
- [x] Pass `typecheck`, `build`, `npm test` (15/15, 94/94), `validate`, `npm audit --omit=dev`, `gitleaks`, fresh `sf-verifier-qa` `PASS` (3-round adversarial audit), and `check-gate` `12/12`.
