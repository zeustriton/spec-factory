import type { FactoryMode, LoadedCore, LoadedRole, LoadedWorkflow } from "../core/schemas.js";
import type { PlannedFile } from "../fs/writer.js";

export function selectWorkflows(core: LoadedCore, mode: FactoryMode): LoadedWorkflow[] {
  if (mode === "hybrid") return core.workflows;
  return core.workflows.filter((wf) => wf.frontmatter.mode === mode);
}

export function renderRoleSkill(role: LoadedRole): string {
  const fm = role.frontmatter;
  const frontmatterLines = [
    "---",
    `name: sf-${fm.id}`,
    `description: ${JSON.stringify(fm.description)}`,
    "---",
    "",
  ];
  return `${frontmatterLines.join("\n")}${role.body}\n`;
}

export function renderWorkflowSkill(workflow: LoadedWorkflow): string {
  const fm = workflow.frontmatter;
  const stepLines = fm.steps.map((step, index) => {
    if (step.type === "gate") {
      const checklistNote = step.checklist ? ` (checklist: \`${step.checklist}\`)` : "";
      return `${index + 1}. **[GATE: \`${step.id}\`]** ${step.message} — options: \`${step.options.join(" | ")}\`, on reject: \`${step.on_reject}\`${checklistNote}`;
    }
    const freshNote = step.requires_fresh_session ? " *(requires fresh session)*" : "";
    return `${index + 1}. **\`${step.role}\`** (\`${step.id}\`)${freshNote}: ${step.summary}`;
  });

  return [
    "---",
    `name: sf-${fm.id}`,
    `description: ${JSON.stringify(fm.description)}`,
    "---",
    "",
    workflow.body,
    "",
    "## Security Baseline",
    ...fm.security_baseline.map((item) => `- ${item}`),
    "",
    "## Execution Steps",
    ...stepLines,
    "",
  ].join("\n");
}

export function renderAgentFile(role: LoadedRole): string {
  const fm = role.frontmatter;
  return [
    "---",
    `name: sf-${fm.id}`,
    `description: ${JSON.stringify(fm.description)}`,
    `phase: ${fm.phase}`,
    `can_write_code: ${fm.can_write_code}`,
    `can_approve_own_work: ${fm.can_approve_own_work}`,
    "---",
    "",
    role.body,
    "",
  ].join("\n");
}

export function renderManagedGuide(core: LoadedCore, mode: FactoryMode): string {
  const workflowIds = selectWorkflows(core, mode)
    .map((wf) => `\`sf-${wf.frontmatter.id}\``)
    .join(", ");
  const roleIds = core.roles.map((r) => `\`sf-${r.frontmatter.id}\``).join(", ");

  return [
    "## Spec Factory (Token-Efficient, Security-First)",
    "",
    `Mode: \`${mode}\` | Workflows: ${workflowIds} | Roles: ${roleIds}`,
    "",
    "### Non-Negotiable Rules",
    "- **Plan before build:** `specs/<id>/` (greenfield) or `changes/<id>/` (brownfield / `skip_specs: true`).",
    "- **Author != Reviewer:** `sf-builder` hands off via `handoff.md` to a **fresh `sf-verifier-qa` session**.",
    "- **Evidence gate:** run `spec-factory check-gate <dir>` (enforces contracts, no placeholders, QA `PASS`, `APPROVED`, `npm audit`).",
    "- **Security-First:** OWASP Top 10:2025 + LLM v2.0 + ASVS v5.0; scan changed files with `gitleaks` / `semgrep`.",
    "- **Save tokens:** use `codebase-memory-mcp` before broad greps/full reads; load `.spec-factory/templates/` on demand (`.NET`: read `codebase-memory-guide.md`).",
  ].join("\n");
}

export function renderSecurityHookFiles(): PlannedFile[] {
  const preCommitConfig = [
    "repos:",
    "  - repo: https://github.com/gitleaks/gitleaks",
    "    rev: v8.24.0",
    "    hooks:",
    "      - id: gitleaks",
    "  - repo: https://github.com/semgrep/pre-commit",
    "    rev: v1.116.0",
    "    hooks:",
    "      - id: semgrep",
    "        args: ['--config=p/owasp-top-ten', '--error']",
    "",
  ].join("\n");

  const gitleaksToml = [
    'title = "spec-factory gitleaks config"',
    "",
    "[extend]",
    "useDefault = true",
    "",
    "# Narrow allowlist for obvious fake/example tokens only — NEVER ignore whole tests/ directories.",
    "[allowlist]",
    'description = "Example placeholders only"',
    "regexes = [",
    "  '''EXAMPLE_KEY_DO_NOT_USE''',",
    "  '''your-api-key-here''',",
    "]",
    "",
  ].join("\n");

  const semgrepIgnore = [
    "node_modules/",
    "dist/",
    "coverage/",
    "*.min.js",
    "*.lock",
    "package-lock.json",
    "",
  ].join("\n");

  return [
    { relativePath: ".pre-commit-config.yaml", content: preCommitConfig, kind: "file" },
    { relativePath: ".gitleaks.toml", content: gitleaksToml, kind: "file" },
    { relativePath: ".semgrepignore", content: semgrepIgnore, kind: "file" },
  ];
}

export function renderSharedCoreFiles(core: LoadedCore, mode: FactoryMode): PlannedFile[] {
  const files: PlannedFile[] = [];
  for (const template of core.templates) {
    const dest =
      template.name === "constitution.md"
        ? ".spec-factory/constitution.md"
        : `.spec-factory/templates/${template.name}`;
    files.push({
      relativePath: dest,
      content: template.content,
      kind: "file",
    });
  }

  for (const workflow of selectWorkflows(core, mode)) {
    files.push({
      relativePath: `.spec-factory/workflows/${workflow.frontmatter.id}.md`,
      content: renderWorkflowSkill(workflow),
      kind: "file",
    });
  }

  return files;
}
