import { existsSync } from "node:fs";
import path from "node:path";
import { generateAllPlannedFiles, parseToolSelection } from "../../adapters/index.js";
import { renderSecurityHookFiles } from "../../adapters/render.js";
import { loadCore } from "../../core/loader.js";
import { ModeSchema } from "../../core/schemas.js";
import { readManifest, writeManifest } from "../../fs/fingerprint.js";
import { applyPlannedFiles } from "../../fs/writer.js";

export interface SyncOptions {
  dryRun?: boolean;
  force?: boolean;
  json?: boolean;
  targetDir?: string;
  toolVersion: string;
}

export function runSync(options: SyncOptions): number {
  const targetDir = path.resolve(options.targetDir ?? process.cwd());
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const asJson = options.json ?? false;

  const manifest = readManifest(targetDir);
  if (!manifest) {
    throw new Error("No .spec-factory/manifest.json found. Run 'spec-factory init' first.");
  }

  const tools = parseToolSelection(manifest.tools.join(","));
  const modeResult = ModeSchema.safeParse(manifest.mode);
  if (!modeResult.success) {
    throw new Error(`Invalid mode '${manifest.mode}' in manifest.json`);
  }
  const mode = modeResult.data;

  const core = loadCore();
  const constitutionPath = path.join(targetDir, ".spec-factory", "constitution.md");
  const planned = generateAllPlannedFiles(core, tools, mode, targetDir).filter(
    (file) => !(file.relativePath === ".spec-factory/constitution.md" && existsSync(constitutionPath)),
  );
  if (manifest.withHooks) {
    planned.push(...renderSecurityHookFiles());
  }
  const summary = applyPlannedFiles(targetDir, planned, {
    dryRun,
    force,
    previousManifest: manifest,
  });

  if (!dryRun && !summary.hasConflicts) {
    writeManifest(targetDir, {
      version: "1",
      toolVersion: options.toolVersion,
      tools,
      mode,
      ...(manifest.withHooks ? { withHooks: true } : {}),
      hashes: summary.newHashes,
    });
  }

  if (asJson) {
    process.stdout.write(
      `${JSON.stringify(
        {
          command: "sync",
          targetDir,
          mode,
          tools,
          dryRun,
          hasConflicts: summary.hasConflicts,
          results: summary.results,
        },
        null,
        2,
      )}\n`,
    );
  } else {
    const header = dryRun ? "[dry-run] Planned spec-factory sync" : "spec-factory sync complete";
    process.stdout.write(`${header} (${mode}) for tools: ${tools.join(", ")}\n`);
    for (const r of summary.results) {
      const suffix = r.reason ? ` — ${r.reason}` : "";
      process.stdout.write(`  [${r.action}] ${r.relativePath}${suffix}\n`);
    }
  }

  return summary.hasConflicts ? 2 : 0;
}
