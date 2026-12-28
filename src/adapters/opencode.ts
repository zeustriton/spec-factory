import type { PlannedFile } from "../fs/writer.js";
import { detectDotnetProject, renderAgentFile, renderManagedGuide, renderRoleSkill, renderWorkflowSkill, selectWorkflows } from "./render.js";
import type { ToolAdapter } from "./types.js";

export const opencodeAdapter: ToolAdapter = {
  id: "opencode",
  displayName: "OpenCode",
  skillsDir: ".opencode/skills",
  generate({ core, mode, targetDir }): PlannedFile[] {
    const files: PlannedFile[] = [];

    for (const role of core.roles) {
      files.push({
        relativePath: `.opencode/skills/sf-${role.frontmatter.id}/SKILL.md`,
        content: renderRoleSkill(role),
        kind: "file",
      });
      files.push({
        relativePath: `.opencode/agents/sf-${role.frontmatter.id}.md`,
        content: renderAgentFile(role),
        kind: "file",
      });
    }

    for (const workflow of selectWorkflows(core, mode)) {
      files.push({
        relativePath: `.opencode/skills/sf-${workflow.frontmatter.id}/SKILL.md`,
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
