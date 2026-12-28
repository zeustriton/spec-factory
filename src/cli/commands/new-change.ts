import path from "node:path";
import { loadCore } from "../../core/loader.js";
import { applyPlannedFiles, type PlannedFile } from "../../fs/writer.js";

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,63}$/;

export type ChangeTier = "trivial" | "standard" | "critical";
export const ALL_CHANGE_TIERS: readonly ChangeTier[] = ["trivial", "standard", "critical"];

const CHANGE_TEMPLATES = ["delta-spec.md", "plan.md", "tasks.md", "handoff.md"] as const;

export interface NewChangeOptions {
  slug: string;
  tier?: string;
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

export function parseChangeTier(raw?: string): ChangeTier {
  const normalized = (raw ?? "standard").trim().toLowerCase();
  if (normalized === "trivial" || normalized === "standard" || normalized === "critical") {
    return normalized;
  }
  throw new Error(`Invalid tier '${raw}'. Valid values: ${ALL_CHANGE_TIERS.join(", ")}`);
}

function buildTrivialHandoff(slug: string): string {
  return [
    "# Trivial Change Handoff",
    "",
    `**Change / Feature**: \`${slug}\``,
    "**Tier**: `trivial`",
    "**Summary**: `<describe docs/typo fix>`",
    "**Verification**: `<command run and result>`",
    "",
  ].join("\n");
}

function buildTrivialDeltaSpec(slug: string): string {
  return [
    "---",
    `change_id: "${slug}"`,
    "mode: brownfield",
    "tier: trivial",
    "skip_specs: true",
    "status: draft",
    "---",
    "",
    `# Trivial Change: ${slug}`,
    "",
    "## Why",
    "Docs, typo, or non-behavioral adjustment.",
    "",
  ].join("\n");
}

export function runNewChange(options: NewChangeOptions): number {
  const slug = validateChangeSlug(options.slug);
  const tier = parseChangeTier(options.tier);
  const targetDir = path.resolve(options.targetDir ?? process.cwd());
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const skipSpecs = tier === "trivial" ? true : (options.skipSpecs ?? false);
  const withUx = options.withUx ?? false;
  const asJson = options.json ?? false;

  const planned: PlannedFile[] = [];

  if (tier === "trivial") {
    planned.push(
      { relativePath: path.join("changes", slug, "delta-spec.md"), content: buildTrivialDeltaSpec(slug), kind: "file" },
      { relativePath: path.join("changes", slug, "handoff.md"), content: buildTrivialHandoff(slug), kind: "file" },
    );
  } else {
    const core = loadCore();
    const templatesByName = new Map(core.templates.map((t) => [t.name, t.content]));
    const templateList = withUx ? [...CHANGE_TEMPLATES, "ux-spec.md" as const] : [...CHANGE_TEMPLATES];

    for (const templateName of templateList) {
      const raw = templatesByName.get(templateName);
      if (raw === undefined) {
        throw new Error(`Required bundled template missing: ${templateName}`);
      }

      let content = raw;
      if (templateName === "delta-spec.md") {
        content = content.replace('change_id: "<change-slug>"', `change_id: "${slug}"`);
        content = content.replace("status: draft", `tier: ${tier}\nstatus: draft`);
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
  }

  const summary = applyPlannedFiles(targetDir, planned, { dryRun, force });

  if (asJson) {
    process.stdout.write(
      `${JSON.stringify(
        {
          command: "new-change",
          slug,
          tier,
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
      ? `[dry-run] Planned ${tier} brownfield change '${slug}'`
      : summary.hasConflicts
        ? `Conflicts detected for '${slug}'`
        : `Created ${tier} brownfield change '${slug}'`;
    process.stdout.write(`${header}\n`);
    for (const r of summary.results) {
      const suffix = r.reason ? ` — ${r.reason}` : "";
      process.stdout.write(`  [${r.action}] ${r.relativePath}${suffix}\n`);
    }
    if (!dryRun && !summary.hasConflicts) {
      if (tier === "trivial") {
        process.stdout.write(
          `Next: edit docs, then run 'spec-factory check-gate changes/${slug}' (auto-blocks non-doc/sensitive edits).\n`,
        );
      } else if (tier === "critical") {
        process.stdout.write(
          `Next: critical tier requires qa-report.md (with FR-xxx evidence), security-checklist.md, and fresh QA session in changes/${slug}/.\n`,
        );
      } else {
        process.stdout.write(
          "Next: before check-gate, copy .spec-factory/templates/qa-report.md and .spec-factory/templates/security-checklist.md into changes/" +
            `${slug}/ (fresh QA session required).\n`,
        );
      }
    }
  }

  return summary.hasConflicts ? 2 : 0;
}
