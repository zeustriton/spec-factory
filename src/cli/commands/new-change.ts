import path from "node:path";
import { loadCore } from "../../core/loader.js";
import { applyPlannedFiles, type PlannedFile } from "../../fs/writer.js";

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,63}$/;

const CHANGE_TEMPLATES = ["delta-spec.md", "plan.md", "tasks.md", "handoff.md"] as const;

export interface NewChangeOptions {
  slug: string;
  skipSpecs?: boolean;
  withUx?: boolean;
  dryRun?: boolean;
  force?: boolean;
  json?: boolean;
  targetDir?: string;
}

export function validateChangeSlug(slug: string): string {
  if (!SLUG_REGEX.test(slug)) {
    throw new Error(
      `Invalid change slug '${slug}'. Use 1-64 lowercase letters, digits, or hyphens, starting with a letter or digit.`,
    );
  }
  return slug;
}

export function runNewChange(options: NewChangeOptions): number {
  const slug = validateChangeSlug(options.slug);
  const targetDir = path.resolve(options.targetDir ?? process.cwd());
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const skipSpecs = options.skipSpecs ?? false;
  const withUx = options.withUx ?? false;
  const asJson = options.json ?? false;

  const core = loadCore();
  const templatesByName = new Map(core.templates.map((t) => [t.name, t.content]));
  const templateList = withUx ? [...CHANGE_TEMPLATES, "ux-spec.md" as const] : [...CHANGE_TEMPLATES];
  const planned: PlannedFile[] = [];

  for (const templateName of templateList) {
    const raw = templatesByName.get(templateName);
    if (raw === undefined) {
      throw new Error(`Required bundled template missing: ${templateName}`);
    }

    let content = raw;
    if (templateName === "delta-spec.md") {
      content = content.replace('change_id: "<change-slug>"', `change_id: "${slug}"`);
      if (skipSpecs) {
        content = content.replace("skip_specs: false", "skip_specs: true");
      }
    } else if (templateName === "ux-spec.md") {
      content = content.replace('change_id: "<change-slug>"', `change_id: "${slug}"`);
    }

    planned.push({
      relativePath: path.join("changes", slug, templateName),
      content,
      kind: "file",
    });
  }

  const summary = applyPlannedFiles(targetDir, planned, { dryRun, force });

  if (asJson) {
    process.stdout.write(
      `${JSON.stringify(
        {
          command: "new-change",
          slug,
          skipSpecs,
          withUx,
          dryRun,
          hasConflicts: summary.hasConflicts,
          results: summary.results,
        },
        null,
        2,
      )}\n`,
    );
  } else {
    const header = dryRun
      ? `[dry-run] Planned brownfield change '${slug}'`
      : summary.hasConflicts
        ? `Conflicts detected for '${slug}'`
        : `Created brownfield change '${slug}'`;
    process.stdout.write(`${header}\n`);
    for (const r of summary.results) {
      const suffix = r.reason ? ` — ${r.reason}` : "";
      process.stdout.write(`  [${r.action}] ${r.relativePath}${suffix}\n`);
    }
    if (!dryRun && !summary.hasConflicts) {
      process.stdout.write(
        "Next: before check-gate, copy .spec-factory/templates/qa-report.md and .spec-factory/templates/security-checklist.md into changes/" +
          `${slug}/ (fresh QA session required).\n`,
      );
    }
  }

  return summary.hasConflicts ? 2 : 0;
}
