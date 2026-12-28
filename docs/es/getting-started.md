# Inicio Rápido en Español

## Requisitos
- **Node.js `>=20`**
- **Git** (recomendado)
- Opcional pero recomendado para los gates de seguridad/rendimiento: **`gitleaks`**, **`semgrep`**, **`k6`**

## 1. Inicializar `spec-factory` en tu proyecto

```bash
# Todas las herramientas en modo híbrido (greenfield + brownfield)
npx spec-factory init --tools all --mode hybrid

# Solo las herramientas que uses
npx spec-factory init --tools claude,opencode,cursor --mode hybrid

# Vista previa sin escribir archivos
npx spec-factory init --tools all --dry-run
```

> **Nota sobre Codex:** `spec-factory` genera los skills en `.agents/skills/` (estándar actual). Si tienes una carpeta antigua `.codex/skills`, te mostrará una advertencia sin borrarla.

## 2. Validar y revisar tu entorno

```bash
# Verifica esquemas de roles/workflows y detecta si algún archivo generado fue modificado
npx spec-factory validate

# Comprueba qué herramientas tienes instaladas (node, git, claude, opencode, codex, cursor, orca, semgrep, gitleaks, k6)
npx spec-factory doctor
```

## 3. Flujo diario recomendado

### Proyecto nuevo (Greenfield)
1. Ajusta `.spec-factory/constitution.md`.
2. Usa **`sf-spec-architect`** para crear `specs/001-mi-feature/spec.md` (con escenarios `WHEN/THEN` y límites de confianza).
3. Usa **`sf-system-architect`** para generar `plan.md`, `adr.md` (si aplica) y `tasks.md`.
4. Usa **`sf-builder`** para implementar y escribir `handoff.md`.
5. Abre una **sesión nueva** con **`sf-verifier-qa`** para emitir `qa-report.md` (`PASS` / `FAIL`).
6. Cierra con **`sf-security-release`** completando `security-checklist.md`.

### Proyecto existente (Brownfield)
1. Crea un cambio en `changes/<mi-cambio>/delta-spec.md` con **`ADDED`**, **`MODIFIED`** y **`REMOVED`** *(o usa `skip_specs: true` si es refactor/docs puro)*.
2. Sigue `plan.md` → `builder` → `handoff.md` → **`verifier-qa` (sesión nueva)** → **`security-release`**.
3. Al aprobarse, integra la delta spec en tus specs vivos y archívala en `changes/archive/`.

## 4. Actualizar adaptadores sin perder tus cambios

```bash
npx spec-factory sync --dry-run
npx spec-factory sync
```

`spec-factory` usa *fingerprints* SHA-256 en `.spec-factory/manifest.json` para avisarte con código de salida `2` si editaste un archivo manualmente, y no lo sobrescribe a menos que pases `--force`.
