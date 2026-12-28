# Independent QA Report

**Change / Feature**: `<id>`
**Reviewer Session**: `<must differ from Builder session>`
**Verdict**: `PASS` | `FAIL`

## Verification Evidence
| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| Build / Typecheck | | | |
| Unit / Integration Tests | | | |
| Acceptance Scenarios (`WHEN / THEN`) | | | |

## Test Quality Audit (`javascript-testing-best-practices`)
- [ ] Tests are flat, independent, and follow **AAA** (*Arrange-Act-Assert*).
- [ ] Negative / boundary / error-handling paths (`A10:2025`) are tested.
- [ ] No flaky timing or hidden global state dependencies.

## Defects Found (Required if `FAIL`)
- `<file:line>` — expected vs actual, reproduction steps.
