import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { ADAPTER_REGISTRY, generateAllPlannedFiles, parseToolSelection } from "../../adapters/index.js";
import { renderSecurityHookFiles } from "../../adapters/render.js";
import { loadCore } from "../../core/loader.js";
import { ModeSchema } from "../../core/schemas.js";
import { readManifest, writeManifest } from "../../fs/fingerprint.js";
import { applyPlannedFiles } from "../../fs/writer.js";

export interface InitOptions {
  tools: string;
  mode: string;
  withHooks?: boolean;
  dryRun?: boolean;
  force?: boolean;
  json?: boolean;
  targetDir?: string;
  toolVersion: string;
}

export function runInit(options: InitOptions): number {
  const targetDir = path.resolve(options.targetDir ?? process.cwd());
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const asJson = options.json ?? false;

  const tools = parseToolSelection(options.tools);
  const modeResult = ModeSchema.safeParse(options.mode.trim().toLowerCase());
  if (!modeResult.success) {
    throw new Error(`Invalid mode '${options.mode}'. Valid values: hybrid, greenfield, brownfield`);
  }
  const mode = modeResult.data;

  const core = loadCore();
  const previousManifest = readManifest(targetDir);
  const planned = generateAllPlannedFiles(core, tools, mode, targetDir);
  if (options.withHooks) {
    planned.push(...renderSecurityHookFiles());
  }

  const summary = applyPlannedFiles(targetDir, planned, {
    dryRun,
    force,
    previousManifest,
  });

  if (!dryRun && !summary.hasConflicts) {
    if (mode === "hybrid" || mode === "greenfield") {
      mkdirSync(path.join(targetDir, "specs"), { recursive: true });
    }
    if (mode === "hybrid" || mode === "brownfield") {
      mkdirSync(path.join(targetDir, "changes"), { recursive: true });
    }
    writeManifest(targetDir, {
      version: "1",
      toolVersion: options.toolVersion,
      tools,
      mode,
      ...(options.withHooks ? { withHooks: true } : {}),
      hashes: summary.newHashes,
    });
  }

  const legacyWarnings: string[] = [];
  const reloadNotes: string[] = [];
  for (const toolId of tools) {
    const adapter = ADAPTER_REGISTRY[toolId];
    for (const legacyDir of adapter.legacyDirs ?? []) {
      if (existsSync(path.join(targetDir, legacyDir))) {
        legacyWarnings.push(`Legacy ${adapter.displayName} directory detected at '${legacyDir}' (new standard: '${adapter.skillsDir}').`);
      }
    }
    if (adapter.requiresIdeReload) {
      reloadNotes.push(`${adapter.displayName}: reload the IDE window to discover new skills under '${adapter.skillsDir}'.`);
    }
  }

  if (asJson) {
    process.stdout.write(
      `${JSON.stringify(
        {
          command: "init",
          targetDir,
          mode,
          tools,
          dryRun,
          hasConflicts: summary.hasConflicts,
          results: summary.results,
          legacyWarnings,
          reloadNotes,
        },
        null,
        2,
      )}\n`,
    );
  } else {
    const header = dryRun
      ? "[dry-run] Planned spec-factory init"
      : summary.hasConflicts
        ? "Conflicts detected — no files were written"
        : "spec-factory initialized";
    process.stdout.write(`${header} (${mode}) for tools: ${tools.join(", ")}\n`);
    for (const r of summary.results) {
      const suffix = r.reason ? ` — ${r.reason}` : "";
      process.stdout.write(`  [${r.action}] ${r.relativePath}${suffix}\n`);
    }
    for (const warn of legacyWarnings) {
      process.stderr.write(`Warning: ${warn}\n`);
    }
    for (const note of reloadNotes) {
      process.stdout.write(`Note: ${note}\n`);
    }
  }

  return summary.hasConflicts ? 2 : 0;
}
