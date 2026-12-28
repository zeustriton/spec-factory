<p align="center">
  <img src="../../assets/banner.svg" alt="Spec Factory — Software Factory de IA híbrida y security-first" width="100%"/>
</p>

# Spec Factory (Guía en Español) — v0.6.0

**Software Factory de IA híbrida (greenfield + brownfield), *security-first*, eficiente en tokens y multi-stack.**

<p align="center">
  <img src="../../assets/factory-flow.svg" alt="Flujo híbrido de 5 roles de Spec Factory" width="100%"/>
</p>

`spec-factory` reúne lo mejor de **BMAD-METHOD**, **GitHub Spec Kit**, **OpenSpec**, **agency-agents**, **Gas Town**, **OWASP** y **`codebase-memory-mcp`** en una única fuente de verdad en Markdown/YAML (`core/`), y genera adaptadores consistentes para **Claude Code**, **OpenCode**, **Codex**, **Orca** y **Cursor**.

- **Inicio rápido:** [docs/es/getting-started.md](./getting-started.md)
- **Comparativa honesta:** [docs/comparison.md](../comparison.md)
- **Changelog:** [CHANGELOG.md](../../CHANGELOG.md)
- **Documentación principal (inglés):** [README.md](../../README.md)

## Los 5 roles esenciales

| Rol | Fase | Responsabilidad principal |
| :--- | :--- | :--- |
| **`spec-architect`** | `specify` | Spec completa (greenfield) o Delta Spec (`ADDED/MODIFIED/REMOVED`, brownfield) + *trust boundaries* |
| **`system-architect`** | `design` | `plan.md` con tabla de *trade-offs*, `adr.md` mínimo (MADR) y `tasks.md` con tests por grupo |
| **`builder`** | `build` | Implementación limpia (`clean-code-typescript`), defaults seguros OWASP y tests **AAA** |
| **`verifier-qa`** | `verify` | Revisión en **sesión independiente** (`PASS` / `FAIL`) con evidencia verificada |
| **`security-release`** | `release` | Gate **OWASP Top 10:2025 + LLM Top 10 v2.0 + ASVS v5.0 + API Security + AISVS**, `gitleaks`/`semgrep`/`osv-scanner` y archive |

## Comandos principales (v0.6.0)
- `spec-factory init --tools all --mode hybrid --with-hooks` — Instala adaptadores y hooks pre-commit (`gitleaks` + `semgrep`). **Detecta repos `.NET / C#` automáticamente** (`*.sln`, `*.slnx`, `*.csproj`).
- `spec-factory new-change <slug>` — Crea la carpeta brownfield `changes/<slug>/`.
- `spec-factory check-gate <ruta>` — Verifica mecánicamente contratos, QA independiente (`PASS`), checklist OWASP (`APPROVED`), placeholders, `npm audit` y `osv-scanner`.
- `spec-factory doctor` — Revisa motores SDD, servidores MCP (`codebase-memory-mcp`, `semgrep-mcp`) y escáneres (`gitleaks`, `semgrep`, `pre-commit`, `osv-scanner`, `trivy`, `k6`).
- `spec-factory bootstrap [--apply]` y `spec-factory delegate <engine>` — Orquesta `specify`, `openspec` y `bmad-method`.

## Ahorro de tokens y detección automática de `.NET / C#`
1. `AGENTS.md` / `CLAUDE.md` se mantienen cortos (**10 líneas** para reglas universales) y piden usar **`codebase-memory-mcp`** antes de hacer búsquedas masivas.
2. En repos **`.NET / C#`** (`*.sln`, `*.slnx`, `*.csproj`), `init` agrega automáticamente un bloque de **4 líneas** con los 3 límites conocidos de `codebase-memory-mcp` (sin Roslyn, timeouts de `search_code` en archivos grandes, RAM / procesos huérfanos en Windows) y el fallback con **`dotnet build` / Roslyn**. En repos JS/Python/Go: **0 tokens extra**.
3. Las reglas críticas no dependen solo del prompt: se bloquean con **`check-gate`, `pre-commit`, `gitleaks`, `semgrep` y `osv-scanner`**.
