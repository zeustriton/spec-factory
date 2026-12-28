# Plan: v0.6.1 Adversarial Audit Hardening & Green CI

1. Fix `check-gate.ts` verdict regexes, unchecked `- [ ]` blocker check, `Builder Session` comparison, and generic `<placeholder>` detection.
2. Add `**Builder Session**:` to `core/templates/handoff.md`.
3. Fix `managed-block.ts` replacer callback `() => block`.
4. Hash only managed block content in `writer.ts` and `validate.ts`.
5. Persist `withHooks?: boolean` in `fingerprint.ts`, `init.ts`, and `sync.ts`.
6. Enable `enablePositionalOptions()` + `passThroughOptions()` on `delegate` in `src/cli/index.ts`.
7. Add `.NET` / Python ignore entries to `.semgrepignore` in `src/adapters/render.ts`.
8. Fix `README.md` badge (`Node 20+`) and install commands, update `docs/es/README.md`, `CHANGELOG.md`, `package.json` (`0.6.1`), and `.github/workflows/ci.yml` (Node `20`/`22`).
9. Track `.spec-factory/templates/handoff.md`, add `tests/integration/v061.test.ts`, run verification, fresh independent QA, `check-gate`, `gitleaks`, and push.
