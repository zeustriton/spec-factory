import type { PlannedFile } from "../fs/writer.js";
import { detectDotnetProject, renderManagedGuide } from "./render.js";
import type { ToolAdapter } from "./types.js";

export const orcaAdapter: ToolAdapter = {
  id: "orca",
  displayName: "Orca",
  generate({ core, mode, targetDir }): PlannedFile[] {
    const playbook = [
      "# Orca Worktree & Parallel Agent Handoff Playbook",
      "",
      `Mode: \`${mode}\` | Security Baseline: **OWASP Top 10:2025 + LLM Top 10 v2.0 + ASVS v5.0**`,
      "",
      "## 1. Isolate Parallel Builders with Git Worktrees",
      "- Assign each independent task group in `tasks.md` to its own **Orca worktree**.",
      "- Never let two `sf-builder` sessions edit the same files concurrently.",
      "",
      "## 2. Enforce `Author != Reviewer` Across Sessions",
      "1. `sf-builder` completes tasks, runs local build/tests, and writes `handoff.md`.",
      "2. Spawn a **fresh `sf-verifier-qa` session** pointing at the same worktree/branch and `handoff.md`.",
      "3. Only after `qa-report.md` emits **`PASS`**, run a fresh **`sf-security-release`** session.",
      "4. On **`APPROVED`**, merge the worktree branch and archive brownfield delta specs.",
      "",
      "## 3. Surviving Session Restarts",
      "- Keep `handoff.md`, `qa-report.md`, and `security-checklist.md` committed or tracked in git (never rely solely on chat history).",
      "",
    ].join("\n");

    return [
      {
        relativePath: ".orca/playbooks/worktree-handoff.md",
        content: playbook,
        kind: "file",
      },
      {
        relativePath: "AGENTS.md",
        content: renderManagedGuide(core, mode, { isDotnet: detectDotnetProject(targetDir) }),
        kind: "managed-block",
      },
    ];
  },
};
