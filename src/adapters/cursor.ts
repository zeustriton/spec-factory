import type { PlannedFile } from "../fs/writer.js";
import { detectDotnetProject, renderManagedGuide, renderRoleSkill, renderWorkflowSkill, selectWorkflows } from "./render.js";
import type { ToolAdapter } from "./types.js";

export const cursorAdapter: ToolAdapter = {
  id: "cursor",
  displayName: "Cursor",
  skillsDir: ".cursor/skills",
  requiresIdeReload: true,
  generate({ core, mode, targetDir }): PlannedFile[] {
    const files: PlannedFile[] = [];

    for (const role of core.roles) {
      files.push({
        relativePath: `.cursor/skills/sf-${role.frontmatter.id}/SKILL.md`,
        content: renderRoleSkill(role),
        kind: "file",
      });
    }

    for (const workflow of selectWorkflows(core, mode)) {
      files.push({
        relativePath: `.cursor/skills/sf-${workflow.frontmatter.id}/SKILL.md`,
        content: renderWorkflowSkill(workflow),
        kind: "file",
      });
    }

    const ruleContent = [
      "---",
      'description: "Spec Factory hybrid, security-first AI software factory rules"',
      "alwaysApply: true",
      "---",
      "",
      renderManagedGuide(core, mode, { isDotnet: detectDotnetProject(targetDir) }),
      "",
    ].join("\n");

    files.push({
      relativePath: ".cursor/rules/spec-factory.mdc",
      content: ruleContent,
      kind: "file",
    });

    return files;
  },
};
