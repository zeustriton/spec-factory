import type { PlannedFile } from "../fs/writer.js";
import { detectDotnetProject, renderAgentFile, renderManagedGuide, renderRoleSkill, renderWorkflowSkill, selectWorkflows } from "./render.js";
import type { ToolAdapter } from "./types.js";

export const claudeAdapter: ToolAdapter = {
  id: "claude",
  displayName: "Claude Code",
  skillsDir: ".claude/skills",
  generate({ core, mode, targetDir }): PlannedFile[] {
    const files: PlannedFile[] = [];

    for (const role of core.roles) {
      files.push({
        relativePath: `.claude/skills/sf-${role.frontmatter.id}/SKILL.md`,
        content: renderRoleSkill(role),
        kind: "file",
      });
      files.push({
        relativePath: `.claude/agents/sf-${role.frontmatter.id}.md`,
        content: renderAgentFile(role),
        kind: "file",
      });
    }

    for (const workflow of selectWorkflows(core, mode)) {
      files.push({
        relativePath: `.claude/skills/sf-${workflow.frontmatter.id}/SKILL.md`,
        content: renderWorkflowSkill(workflow),
        kind: "file",
      });
    }

    files.push({
      relativePath: "CLAUDE.md",
      content: renderManagedGuide(core, mode, { isDotnet: detectDotnetProject(targetDir) }),
      kind: "managed-block",
    });

    return files;
  },
};
