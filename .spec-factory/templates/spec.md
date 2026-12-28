# Specification: <Feature Name>

**ID**: `<###-feature-slug>` | **Mode**: `greenfield` | **Status**: `Draft`

## Problem & Goal
Why are we building this now? What measurable outcome defines success?

## User Scenarios (Observable Behavior)

### Scenario 1: <Primary Flow>
- **WHEN** <trigger/action>
- **THEN** <observable outcome>

### Scenario 2: <Error / Edge Case>
- **WHEN** <invalid input or failure condition>
- **THEN** <fail-closed behavior and clear error>

## Functional Requirements
- **FR-001**: System MUST ...
- **FR-002**: System MUST ...

## Security & Trust Boundaries (OWASP)
- **Untrusted Inputs**: `<user input, files, webhooks, prompts, external APIs>`
- **Auth / Access Control (`A01:2025` / `A07:2025`)**: `<who may perform this action?>`
- **Sensitive Data / Secrets (`A04:2025` / `LLM02`)**: `<PII, tokens, credentials>`
- **AI / LLM / MCP Surface (`LLM01`, `LLM06`)**: `<N/A or prompt injection / excessive agency controls>`

## Primary Sources
- `<Official URL or standard>` — verified `<YYYY-MM-DD>`

## Non-Goals (Out of Scope)
- Explicitly list what this spec will NOT build.
