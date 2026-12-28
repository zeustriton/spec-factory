---
change_id: "<change-slug>"
mode: brownfield
skip_specs: false
status: draft
---

# Delta Spec: <Change Title>

## Why
1–2 sentences explaining the problem or opportunity.

## Impact
Affected modules, APIs, contracts, or living specs.

## ADDED Requirements

### Requirement: <New capability behavior>
<Observable behavior contract>

#### Scenario: <Happy path>
- **WHEN** <condition>
- **THEN** <expected outcome>

## MODIFIED Requirements

### Requirement: <Existing capability behavior>
<Updated observable behavior contract>

#### Scenario: <Updated behavior>
- **WHEN** <condition>
- **THEN** <expected outcome>

## REMOVED Requirements
- `<Requirement or behavior being retired and migration note>`

## Security & Trust Boundaries (OWASP)
- **Trust Boundary Changes**: `<new inputs, permissions, dependencies, or AI/MCP tools — or N/A with reason>`
- **Failure Mode (`A10:2025`)**: `<how this fails closed>`

> *Pure refactor, tooling, or docs change?* Set `skip_specs: true` in frontmatter instead of inventing requirements.
