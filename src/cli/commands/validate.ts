import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { loadCore, resolveBundledCoreDir, ValidationError } from "../../core/loader.js";
import { readManifest, sha256 } from "../../fs/fingerprint.js";
import { extractManagedBlock } from "../../fs/managed-block.js";

export interface ValidateOptions {
  coreDir?: string;
  targetDir?: string;
  json?: boolean;
}

export function runValidate(options: ValidateOptions = {}): number {
  const coreDir = path.resolve(options.coreDir ?? resolveBundledCoreDir());
  const targetDir = path.resolve(options.targetDir ?? process.cwd());
  const asJson = options.json ?? false;

  const issues: string[] = [];
  let roleCount = 0;
  let workflowCount = 0;
  let templateCount = 0;

  try {
    const core = loadCore(coreDir);
    roleCount = core.roles.length;
    workflowCount = core.workflows.length;
    templateCount = core.templates.length;
  } catch (err) {
    if (err instanceof ValidationError) {
      issues.push(...err.issues);
    } else {
      issues.push(err instanceof Error ? err.message : String(err));
    }
  }

  const driftedFiles: string[] = [];
  const manifest = readManifest(targetDir);
  if (manifest) {
    for (const [relPath, expectedHash] of Object.entries(manifest.hashes)) {
      // User-authored project constitution is expected to be customized after init
      if (relPath === ".spec-factory/constitution.md") continue;
      const fullPath = path.join(targetDir, relPath);
      if (!existsSync(fullPath)) {
        driftedFiles.push(`${relPath} (missing)`);
        continue;
      }
      const rawContent = readFileSync(fullPath, "utf8");
      const targetContent = extractManagedBlock(rawContent) ?? rawContent;
      const actualHash = sha256(targetContent);
      if (actualHash !== expectedHash) {
        driftedFiles.push(`${relPath} (modified)`);
      }
    }
  }

  const ok = issues.length === 0 && driftedFiles.length === 0;

  if (asJson) {
    process.stdout.write(
      `${JSON.stringify(
        {
          command: "validate",
          ok,
          coreDir,
          counts: { roles: roleCount, workflows: workflowCount, templates: templateCount },
          issues,
          driftedFiles,
        },
        null,
        2,
      )}\n`,
    );
  } else if (ok) {
    process.stdout.write(
      `Validation passed: ${roleCount} roles, ${workflowCount} workflows, ${templateCount} templates.\n`,
    );
  } else {
    process.stderr.write("Validation failed:\n");
    for (const issue of issues) {
      process.stderr.write(`  - ${issue}\n`);
    }
    for (const drift of driftedFiles) {
      process.stderr.write(`  - Drift detected: ${drift}\n`);
    }
  }

  return ok ? 0 : 1;
}
