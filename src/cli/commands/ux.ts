import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { findEngineById, getInstallHintForPlatform } from "../../core/engines.js";
import { loadCore } from "../../core/loader.js";
import { detectWorkspaceEngines, resolveSafeWorkspaceFile } from "../../engines/bridges.js";
import { applyPlannedFiles } from "../../fs/writer.js";
import { probeCommand } from "./doctor.js";
import { validateChangeSlug } from "./new-change.js";

export interface UxOptions {
  slug: string;
  importPath?: string;
  fromBmad?: boolean;
  dryRun?: boolean;
  force?: boolean;
  json?: boolean;
  targetDir?: string;
  probeFn?: (command: string, args: string[]) => { available: boolean; detail: string };
}

export function runUx(options: UxOptions): number {
  const slug = validateChangeSlug(options.slug);
  const targetDir = path.resolve(options.targetDir ?? process.cwd());
  const changeDir = path.join(targetDir, "changes", slug);
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const asJson = options.json ?? false;
  const probeFn = options.probeFn ?? probeCommand;

  if (!existsSync(changeDir)) {
    const msg = `Change directory not found: changes/${slug}. Run 'spec-factory new-change ${slug} --with-ux' first.`;
    if (asJson) {
      process.stdout.write(`${JSON.stringify({ command: "ux", ok: false, error: msg }, null, 2)}\n`);
    } else {
      process.stderr.write(`Error: ${msg}\n`);
    }
    return 1;
  }

  const workspace = detectWorkspaceEngines(targetDir);
  const bmadSpec = findEngineById("bmad-method");
  const bmadAvailable = bmadSpec ? probeFn(bmadSpec.command, bmadSpec.versionArgs).available : false;

  let sourceLabel = "template:ux-spec.md";
  let content: string;

  const requestedImport = options.importPath;
  const autoBmadArtifact =
    !requestedImport && options.fromBmad ? workspace.bmad.uxArtifacts[0] : undefined;
  const effectiveImport = requestedImport ?? autoBmadArtifact;

  if (options.fromBmad && !effectiveImport) {
    const msg = "No UX markdown artifact found under _bmad-output/. Run BMAD UX workflow first or pass --import <path>.";
    if (asJson) {
      process.stdout.write(`${JSON.stringify({ command: "ux", ok: false, error: msg }, null, 2)}\n`);
    } else {
      process.stderr.write(`Error: ${msg}\n`);
    }
    return 1;
  }

  if (effectiveImport) {
    const safeFile = resolveSafeWorkspaceFile(targetDir, effectiveImport);
    if (!safeFile) {
      const msg = `Refusing to import missing or out-of-workspace file: ${effectiveImport}`;
      if (asJson) {
        process.stdout.write(`${JSON.stringify({ command: "ux", ok: false, error: msg }, null, 2)}\n`);
      } else {
        process.stderr.write(`Error: ${msg}\n`);
      }
      return 1;
    }
    if (!/\.(?:md|markdown)$/i.test(safeFile)) {
      const msg = `Refusing to import non-markdown file: ${effectiveImport}. Only .md or .markdown files are allowed.`;
      if (asJson) {
        process.stdout.write(`${JSON.stringify({ command: "ux", ok: false, error: msg }, null, 2)}\n`);
      } else {
        process.stderr.write(`Error: ${msg}\n`);
      }
      return 1;
    }
    const importedBody = readFileSync(safeFile, "utf8").trim();
    const relSource = path.relative(targetDir, safeFile).replace(/\\/g, "/");
    sourceLabel = `imported:${relSource}`;
    content = [
      "---",
      `change_id: "${slug}"`,
      "status: draft",
      `engine: ${options.fromBmad || relSource.startsWith("_bmad-output/") ? "bmad-method" : "imported"}`,
      `source: ${JSON.stringify(relSource)}`,
      "---",
      "",
      importedBody,
      "",
    ].join("\n");
  } else {
    const core = loadCore();
    const tpl = core.templates.find((t) => t.name === "ux-spec.md");
    if (!tpl) {
      throw new Error("Required bundled template missing: ux-spec.md");
    }
    content = tpl.content.replace('change_id: "<change-slug>"', `change_id: "${slug}"`);
  }

  const summary = applyPlannedFiles(
    targetDir,
    [{ relativePath: path.join("changes", slug, "ux-spec.md"), content, kind: "file" }],
    { dryRun, force },
  );

  const bmadHint =
    !bmadAvailable && bmadSpec
      ? `Optional: install BMAD-METHOD for guided UX workflows -> ${getInstallHintForPlatform(bmadSpec)}`
      : null;

  if (asJson) {
    process.stdout.write(
      `${JSON.stringify(
        {
          command: "ux",
          slug,
          source: sourceLabel,
          bmadAvailable,
          bmadUxArtifacts: workspace.bmad.uxArtifacts,
          dryRun,
          hasConflicts: summary.hasConflicts,
          results: summary.results,
          ...(bmadHint ? { hint: bmadHint } : {}),
        },
        null,
        2,
      )}\n`,
    );
  } else {
    const header = dryRun
      ? `[dry-run] Planned UX spec for '${slug}' (${sourceLabel})`
      : summary.hasConflicts
        ? `Conflicts detected — no files were written for '${slug}'`
        : `Prepared UX spec for '${slug}' (${sourceLabel})`;
    process.stdout.write(`${header}\n`);
    for (const r of summary.results) {
      const suffix = r.reason ? ` — ${r.reason}` : "";
      process.stdout.write(`  [${r.action}] ${r.relativePath}${suffix}\n`);
    }
    if (!effectiveImport && workspace.bmad.uxArtifacts.length > 0) {
      process.stdout.write(
        `Detected BMAD UX artifact(s): ${workspace.bmad.uxArtifacts.join(", ")}. Re-run with --from-bmad to import.\n`,
      );
    }
    if (bmadHint) {
      process.stdout.write(`${bmadHint}\n`);
    }
  }

  return summary.hasConflicts ? 2 : 0;
}
