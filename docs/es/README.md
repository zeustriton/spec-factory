<p align="center">
  <img src="../../assets/banner.svg" alt="Spec Factory — Software Factory de IA híbrida y security-first" width="100%"/>
</p>

# Spec Factory (Guía en Español) — v1.2.0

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

## Comandos principales (v1.2.0)
- `spec-factory init --tools all --mode hybrid --with-hooks` — Instala adaptadores y hooks pre-commit (`gitleaks v8.30.1` + `semgrep v1.190.0`). Preflight transaccional y **detección automática de repos `.NET / C#`** (`*.sln`, `*.slnx`, `*.csproj`).
- `spec-factory new-change <slug> [--with-ux]` — Crea la carpeta brownfield `changes/<slug>/` (con `--with-ux` agrega [`ux-spec.md`](../../core/templates/ux-spec.md) bajo demanda).
- `spec-factory ux <slug> [--from-bmad | --import <ruta.md>]` — Crea o importa `ux-spec.md` desde `_bmad-output/` con validación segura (solo `.md`/`.markdown`, confinado dentro del repo).
- `spec-factory check-gate <ruta>` — Verifica mecánicamente contratos, QA independiente (`PASS`), checklist OWASP (`APPROVED`), `ux-states`/`ux-a11y` (si existe `ux-spec.md`), placeholders, `npm audit` y `osv-scanner`.
- `spec-factory archive <slug>` — Archiva solo cambios que pasaron `check-gate` (sin `--skip-gate`), con backup/rollback atómico en `--force`, merge a `specs/<slug>.md` o delegación real a `openspec archive`.
- `spec-factory engine run <specify|openspec> <acción> [args...]` — Ejecuta acciones allowlisteadas reales con `shell: false` (en `bmad-method` usa `delegate` sin inventar flags).
- `spec-factory doctor [--profile core|security|full]` — Perfiles *core-first* (`core` requiere solo `node` + `git`, `security` suma escáneres, `full` muestra todo). Reporta motores SDD (`[bridged]` / `[passthrough]`), artefactos del workspace, diagnósticos `.NET / C#` (`dotnet`, `csharp-ls`), procesos huérfanos en Windows (`cbm-orphans`, solo lectura) y hints multi-OS (`winget`/`scoop`/`brew`).
- `spec-factory bootstrap [--apply]` y `spec-factory delegate <engine>` — Orquesta `specify`, `openspec` y `bmad-method`.

## Novedades clave (`v0.6.2` → `v1.2.0`)
- **Multiplataforma Windows + Linux + macOS (`v0.6.2`):** ejecución segura de shims `.cmd` y `npm-cli.js` (`shell: false`), normalización CRLF → LF en hashes SHA-256 (sin falso drift con `core.autocrlf=true`) y CI en `ubuntu-latest` + `windows-latest` × Node `20`/`22`.
- **Endurecimiento (`v0.7.0`):** preflight transaccional en `init`/`sync`/`new-change`, job dedicado de `gitleaks` en CI (`v3.0.0` SHA-pinned), filtro estricto `status: draft` y diagnóstico truncado de `stderr` en `osv-scanner`.
- **UX real y puentes de motor (`v0.8.0`):** [`core/templates/ux-spec.md`](../../core/templates/ux-spec.md) (12º template, 0 tokens extra en repos backend/CLI), `ux`, `archive`, `engine run` y detección de artefactos locales en `doctor`.
- **Lanzamiento público en npm (`v1.0.0`):** metadata completa, `publishConfig.access: "public"`, `prepublishOnly`, shebang LF y workflow de provenance (`.github/workflows/release.yml`).
- **Tiers sin fricción y evidencia real (`v1.1.0`):** `--tier trivial|standard|critical` con guard anti-downgrade en `git diff`, trazabilidad `FR-xxx` (`--strict-trace`), `--verify-cmd` seguro (`shell: false`) y aviso honesto sobre alcance de checks mecánicos.
- **Perfiles *core-first* y soporte nativo `.NET / Windows` (`v1.2.0`):** `doctor --profile core|security|full` (0 herramientas externas obligatorias), `dotnet-vuln` nativo en `check-gate` (`dotnet list package --vulnerable --include-transitive --format json`), detección de `csharp-ls` y aviso de solo lectura de procesos `codebase-memory-mcp.exe` huérfanos en Windows.
- **Próximo (`v2.0.0` — simplificación radical):** spec de qué se borra y qué queda en [`docs/v2-0-0-deletion-spec.md`](../v2-0-0-deletion-spec.md) (`init --local`, 1 archivo `.specs/<slug>.md`, `verify` estricto por defecto con `--save-cmd` y `--audit-baseline`, sin wrappers externos).

## Ahorro de tokens y detección automática de `.NET / C#`
1. `AGENTS.md` / `CLAUDE.md` se mantienen cortos (**10 líneas** para reglas universales) y piden usar **`codebase-memory-mcp`** antes de hacer búsquedas masivas.
2. En repos **`.NET / C#`** (`*.sln`, `*.slnx`, `*.csproj`), `init` agrega automáticamente un bloque de **4 líneas** con los 3 límites conocidos de `codebase-memory-mcp` (sin Roslyn, timeouts de `search_code` en archivos grandes, RAM / procesos huérfanos en Windows) y el fallback con **`dotnet build` / Roslyn**. En repos JS/Python/Go: **0 tokens extra**.
3. Las reglas críticas no dependen solo del prompt: se bloquean con **`check-gate`, `pre-commit`, `gitleaks`, `semgrep` y `osv-scanner`**.
