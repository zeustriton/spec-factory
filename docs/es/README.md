<p align="center">
  <img src="../../assets/banner.svg" alt="Spec Factory — Software Factory de IA híbrida y security-first" width="100%"/>
</p>

# Spec Factory (Guía en Español)

**Software Factory de IA híbrida (greenfield + brownfield), *security-first* y ligera.**

<p align="center">
  <img src="../../assets/factory-flow.svg" alt="Flujo híbrido de 5 roles de Spec Factory" width="100%"/>
</p>

`spec-factory` reúne lo mejor de **BMAD-METHOD**, **GitHub Spec Kit**, **OpenSpec**, **agency-agents**, **Gas Town** y **OWASP** en una única fuente de verdad en Markdown/YAML (`core/`), y genera adaptadores consistentes para **Claude Code**, **OpenCode**, **Codex**, **Orca** y **Cursor**.

- **Inicio rápido:** [docs/es/getting-started.md](./getting-started.md)
- **Comparativa honesta:** [docs/comparison.md](../comparison.md)
- **Documentación principal (inglés):** [README.md](../../README.md)

## Los 5 roles esenciales

| Rol | Fase | Responsabilidad principal |
| :--- | :--- | :--- |
| **`spec-architect`** | `specify` | Spec completa (greenfield) o Delta Spec (`ADDED/MODIFIED/REMOVED`, brownfield) + *trust boundaries* |
| **`system-architect`** | `design` | `plan.md` con tabla de *trade-offs*, `adr.md` mínimo (MADR) y `tasks.md` con tests por grupo |
| **`builder`** | `build` | Implementación limpia (`clean-code-typescript`), defaults seguros OWASP y tests **AAA** |
| **`verifier-qa`** | `verify` | Revisión en **sesión independiente** (`PASS` / `FAIL`) con evidencia verificada |
| **`security-release`** | `release` | Gate **OWASP Top 10:2025 + LLM Top 10 v2.0 + ASVS v5.0**, `gitleaks`/`semgrep`, `k6` y archive |

## Principios innegociables
1. **Plan antes de construir.**
2. **Autor ≠ Revisor** (`builder` nunca puede aprobar su propio trabajo).
3. **Security-First desde el spec hasta el release.**
4. **Cero *lock-in* y un solo runtime** (Node.js `>=20`, sin Python/Docker obligatorio).
