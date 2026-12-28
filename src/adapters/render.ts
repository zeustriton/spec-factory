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
  const workflows = selectWorkflows(core, mode);
  const workflowList = workflows
    .map((wf) => `- **${wf.frontmatter.name}** (\`sf-${wf.frontmatter.id}\`): ${wf.frontmatter.description}`)
    .join("\n");
  const roleList = core.roles
    .map((r) => `- **\`sf-${r.frontmatter.id}\`** (\`${r.frontmatter.phase}\`): ${r.frontmatter.description}`)
    .join("\n");

  return [
    "## Spec Factory (Hybrid, Security-First AI Software Factory)",
    "",
    `Mode: \`${mode}\` | Baseline: **OWASP Top 10:2025 + LLM Top 10 v2.0 + ASVS v5.0**`,
    "",
    "### Non-Negotiable Rules",
    "- **Plan before build**: Use `specs/<id>/` (greenfield) or `changes/<id>/` delta specs (brownfield, or `skip_specs: true` for pure refactors/docs).",
    "- **Author != Reviewer**: `sf-builder` MUST hand off via `handoff.md` to a **fresh `sf-verifier-qa` session** before `sf-security-release` can approve.",
    "- **Security-First**: Define trust boundaries upfront, fail closed (`A10:2025`), never hardcode secrets (`gitleaks`), and run `semgrep` / OWASP checklist before release.",
    "",
    "### Core Roles",
    roleList,
    "",
    "### Active Workflows",
    workflowList,
    "",
    "### Templates",
    "Located under `.spec-factory/templates/` (including `security-checklist.md`, `qa-report.md`, `handoff.md`, `adr.md`, and `perf-thresholds.md`).",
  ].join("\n");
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
