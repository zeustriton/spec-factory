import type { PlannedFile } from "../fs/writer.js";
import { detectDotnetProject, renderManagedGuide, renderRoleSkill, renderWorkflowSkill, selectWorkflows } from "./render.js";
import type { ToolAdapter } from "./types.js";

export const codexAdapter: ToolAdapter = {
  id: "codex",
  displayName: "OpenAI Codex",
  skillsDir: ".agents/skills",
  legacyDirs: [".codex/skills"],
  generate({ core, mode, targetDir }): PlannedFile[] {
    const files: PlannedFile[] = [];

    for (const role of core.roles) {
      files.push({
        relativePath: `.agents/skills/sf-${role.frontmatter.id}/SKILL.md`,
        content: renderRoleSkill(role),
        kind: "file",
      });
    }

    for (const workflow of selectWorkflows(core, mode)) {
      files.push({
        relativePath: `.agents/skills/sf-${workflow.frontmatter.id}/SKILL.md`,
        content: renderWorkflowSkill(workflow),
        kind: "file",
      });
    }

    files.push({
      relativePath: "AGENTS.md",
      content: renderManagedGuide(core, mode, { isDotnet: detectDotnetProject(targetDir) }),
      kind: "managed-block",
    });

    return files;
  },
};
