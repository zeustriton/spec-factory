import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseFrontmatter } from "./parser.js";
import {
  type LoadedCore,
  type LoadedRole,
  type LoadedTemplate,
  type LoadedWorkflow,
  RoleFrontmatterSchema,
  WorkflowFrontmatterSchema,
} from "./schemas.js";

export class ValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Core validation failed with ${issues.length} issue(s):\n${issues.map((i) => `  - ${i}`).join("\n")}`);
    this.name = "ValidationError";
  }
}

export function resolveBundledCoreDir(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  // Works from both src/core and dist/core
  return path.resolve(currentDir, "..", "..", "core");
}

function listMarkdownFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((entry) => entry.endsWith(".md"))
    .sort()
    .map((entry) => path.join(dir, entry));
}

function formatZodIssues(filePath: string, issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): string[] {
  return issues.map((issue) => {
    const field = issue.path.length > 0 ? issue.path.map(String).join(".") : "<root>";
    return `${filePath} [${field}]: ${issue.message}`;
  });
}

const REQUIRED_ROLE_SECTIONS = [
  "## Identity",
  "## Core Mission",
  "## Critical Rules",
  "## Handoff",
] as const;

export function loadCore(coreDir: string = resolveBundledCoreDir()): LoadedCore {
  const issues: string[] = [];

  if (!existsSync(coreDir)) {
    throw new ValidationError([`Core directory not found: ${coreDir}`]);
  }

  const roles: LoadedRole[] = [];
  const roleFiles = listMarkdownFiles(path.join(coreDir, "roles"));
  const seenRoleIds = new Set<string>();

  for (const filePath of roleFiles) {
    try {
      const raw = readFileSync(filePath, "utf8");
      const { data, body } = parseFrontmatter(raw, filePath);
      const parsed = RoleFrontmatterSchema.safeParse(data);
      if (!parsed.success) {
        issues.push(...formatZodIssues(filePath, parsed.error.issues));
        continue;
      }
      if (seenRoleIds.has(parsed.data.id)) {
        issues.push(`${filePath}: duplicate role id '${parsed.data.id}'`);
        continue;
      }
      seenRoleIds.add(parsed.data.id);

      for (const section of REQUIRED_ROLE_SECTIONS) {
        if (!body.includes(section)) {
          issues.push(`${filePath}: missing required section '${section}'`);
        }
      }

      roles.push({ frontmatter: parsed.data, body, filePath });
    } catch (err) {
      issues.push(err instanceof Error ? err.message : String(err));
    }
  }

  const workflows: LoadedWorkflow[] = [];
  const workflowFiles = listMarkdownFiles(path.join(coreDir, "workflows"));
  const seenWorkflowIds = new Set<string>();

  for (const filePath of workflowFiles) {
    try {
      const raw = readFileSync(filePath, "utf8");
      const { data, body } = parseFrontmatter(raw, filePath);
      const parsed = WorkflowFrontmatterSchema.safeParse(data);
      if (!parsed.success) {
        issues.push(...formatZodIssues(filePath, parsed.error.issues));
        continue;
      }
      if (seenWorkflowIds.has(parsed.data.id)) {
        issues.push(`${filePath}: duplicate workflow id '${parsed.data.id}'`);
        continue;
      }
      seenWorkflowIds.add(parsed.data.id);

      const hasGate = parsed.data.steps.some((step) => step.type === "gate");
      if (!hasGate) {
        issues.push(`${filePath}: workflow must include at least one declarative 'type: gate' step`);
      }

      workflows.push({ frontmatter: parsed.data, body, filePath });
    } catch (err) {
      issues.push(err instanceof Error ? err.message : String(err));
    }
  }

  const templates: LoadedTemplate[] = [];
  const templateFiles = listMarkdownFiles(path.join(coreDir, "templates"));
  for (const filePath of templateFiles) {
    templates.push({
      name: path.basename(filePath),
      content: readFileSync(filePath, "utf8"),
      filePath,
    });
  }

  if (issues.length > 0) {
    throw new ValidationError(issues);
  }

  return { roles, workflows, templates };
}
