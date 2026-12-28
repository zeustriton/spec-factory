import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import type { FactoryMode, LoadedCore, LoadedRole, LoadedWorkflow } from "../core/schemas.js";
import type { PlannedFile } from "../fs/writer.js";

const DOTNET_IGNORED_DIRS = new Set(["node_modules", ".git", "dist", "bin", "obj", ".spec-factory"]);
const DOTNET_FILE_REGEX = /\.(sln|slnx|csproj)$/i;

export function detectDotnetProject(targetDir?: string, maxDepth = 2): boolean {
  if (!targetDir) return false;
  const root = path.resolve(targetDir);

  function scan(dir: string, depth: number): boolean {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return false;
    }

    for (const entry of entries) {
      if (entry.isFile() && DOTNET_FILE_REGEX.test(entry.name)) {
        return true;
      }
    }

    if (depth >= maxDepth) return false;

    for (const entry of entries) {
      if (!entry.isDirectory() || DOTNET_IGNORED_DIRS.has(entry.name)) continue;
      const childPath = path.join(dir, entry.name);
      try {
        if (statSync(childPath).isDirectory() && scan(childPath, depth + 1)) {
          return true;
        }
      } catch {
        // Ignore unreadable directories
      }
    }

    return false;
  }

  return scan(root, 0);
}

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

export function renderManagedGuide(
  core: LoadedCore,
  mode: FactoryMode,
  options: { isDotnet?: boolean } = {},
): string {
  const workflowIds = selectWorkflows(core, mode)
    .map((wf) => `\`sf-${wf.frontmatter.id}\``)
    .join(", ");
  const roleIds = core.roles.map((r) => `\`sf-${r.frontmatter.id}\``).join(", ");

  const lines = [
    "## Spec Factory (Token-Efficient, Security-First)",
    "",
    `Mode: \`${mode}\` | Workflows: ${workflowIds} | Roles: ${roleIds}`,
    "",
    "### Non-Negotiable Rules",
    "- **Plan before build:** `specs/<id>/` (greenfield) or `changes/<id>/` (brownfield / `skip_specs: true`).",
    "- **Author != Reviewer:** `sf-builder` hands off via `handoff.md` to a **fresh `sf-verifier-qa` session**.",
    "- **Evidence gate:** run `spec-factory check-gate <dir>` (enforces contracts, no placeholders, QA `PASS`, `APPROVED`, `npm audit` / `osv-scanner`).",
    "- **Security-First:** OWASP Top 10:2025 + LLM v2.0 + ASVS v5.0; scan changed files with `gitleaks` / `semgrep`.",
    "- **Save tokens:** use `codebase-memory-mcp` before broad greps/full reads; load `.spec-factory/templates/` on demand.",
  ];

  if (options.isDotnet) {
    lines.push(
      "",
      "### .NET / C# Detected (`codebase-memory-mcp` Caveats)",
      "- **No Roslyn semantics:** pair with `dotnet build` or a Roslyn MCP/LSP for LINQ, `reflection`, `dynamic`, source generators, and NuGet DLL types.",
      "- **Large C# files:** prefer bounded `rg -n` over letting `search_code` hit ~120s timeouts.",
      "- **Memory / Windows:** recycle long MCP sessions and check for orphaned `codebase-memory-mcp.exe` processes. Full note: `.spec-factory/templates/codebase-memory-guide.md`.",
    );
  }

  return lines.join("\n");
}

export function renderSecurityHookFiles(): PlannedFile[] {
  const preCommitConfig = [
    "repos:",
    "  - repo: https://github.com/gitleaks/gitleaks",
    "    rev: v8.30.1",
    "    hooks:",
    "      - id: gitleaks",
    "  - repo: https://github.com/semgrep/pre-commit",
    "    rev: v1.190.0",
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
    "bin/",
    "obj/",
    "__pycache__/",
    ".venv/",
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
