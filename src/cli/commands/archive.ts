import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { spawnCrossPlatform } from "../../core/platform.js";
import { detectWorkspaceEngines } from "../../engines/bridges.js";
import { evaluateGate } from "./check-gate.js";
import { probeCommand } from "./doctor.js";
import { validateChangeSlug } from "./new-change.js";

const SKIP_SPECS_REGEX = /^skip_specs:\s*true\b/im;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export interface ArchiveOptions {
  slug: string;
  audit?: boolean;
  dryRun?: boolean;
  force?: boolean;
  json?: boolean;
  targetDir?: string;
  date?: string;
  probeFn?: (command: string, args: string[]) => { available: boolean; detail: string };
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function runArchive(options: ArchiveOptions): number {
  const slug = validateChangeSlug(options.slug);
  const targetDir = path.resolve(options.targetDir ?? process.cwd());
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const asJson = options.json ?? false;
  const audit = options.audit ?? true;
  const datePrefix = options.date ?? todayIsoDate();
  if (!ISO_DATE_REGEX.test(datePrefix)) {
    const msg = `Invalid archive date '${datePrefix}'. Expected YYYY-MM-DD.`;
    if (asJson) {
      process.stdout.write(`${JSON.stringify({ command: "archive", ok: false, error: msg }, null, 2)}\n`);
    } else {
      process.stderr.write(`Error: ${msg}\n`);
    }
    return 1;
  }
  const probeFn = options.probeFn ?? probeCommand;

  const changeDir = path.join(targetDir, "changes", slug);
  if (!existsSync(changeDir)) {
    const msg = `Change directory not found: changes/${slug}`;
    if (asJson) {
      process.stdout.write(`${JSON.stringify({ command: "archive", ok: false, error: msg }, null, 2)}\n`);
    } else {
      process.stderr.write(`Error: ${msg}\n`);
    }
    return 1;
  }

  // Enforce evidence gate before archiving (no --skip-gate bypass)
  const gate = evaluateGate(changeDir, { audit, projectRoot: targetDir });
  if (!gate.ok) {
    if (asJson) {
      process.stdout.write(
        `${JSON.stringify({ command: "archive", ok: false, slug, gate }, null, 2)}\n`,
      );
    } else {
      process.stderr.write(`Cannot archive '${slug}': check-gate FAILED.\n`);
      for (const failure of gate.failures) {
        process.stderr.write(`  [FAIL] ${failure}\n`);
      }
    }
    return 1;
  }

  const workspace = detectWorkspaceEngines(targetDir);
  const openspecChangePath = path.join(targetDir, "openspec", "changes", slug);
  const openspecChangeExists =
    workspace.openspec.detected && existsSync(openspecChangePath) && statSync(openspecChangePath).isDirectory();
  const openspecReady = openspecChangeExists && probeFn("openspec", ["--version"]).available;

  if (openspecReady) {
    if (dryRun) {
      if (asJson) {
        process.stdout.write(
          `${JSON.stringify({ command: "archive", ok: true, mode: "openspec", slug, dryRun: true }, null, 2)}\n`,
        );
      } else {
        process.stdout.write(`[dry-run] Would delegate to: openspec archive ${slug} --yes\n`);
      }
      return 0;
    }
    const res = spawnCrossPlatform("openspec", ["archive", slug, "--yes"], {
      cwd: targetDir,
      stdio: asJson ? "pipe" : "inherit",
      timeout: 30_000,
    });
    if (res.error || res.status !== 0) {
      const detail = res.error ? res.error.message : `exit ${res.status ?? 1}`;
      if (asJson) {
        process.stdout.write(
          `${JSON.stringify({ command: "archive", ok: false, mode: "openspec", slug, error: detail }, null, 2)}\n`,
        );
      } else {
        process.stderr.write(`Error running 'openspec archive ${slug} --yes': ${detail}\n`);
      }
      return 1;
    }
    if (asJson) {
      process.stdout.write(
        `${JSON.stringify({ command: "archive", ok: true, mode: "openspec", slug }, null, 2)}\n`,
      );
    }
    return 0;
  }

  // Standalone spec-factory archive: merge delta into specs/<slug>.md (unless skip_specs: true) and move folder
  const deltaPath = path.join(changeDir, "delta-spec.md");
  const deltaRaw = existsSync(deltaPath) ? readFileSync(deltaPath, "utf8") : "";
  const skipSpecs = SKIP_SPECS_REGEX.test(deltaRaw);
  const specDestRel = path.join("specs", `${slug}.md`);
  const specDestAbs = path.join(targetDir, specDestRel);
  const archiveRoot = path.resolve(targetDir, "changes", "archive");
  const archiveRel = path.join("changes", "archive", `${datePrefix}-${slug}`);
  const archiveAbs = path.resolve(targetDir, archiveRel);
  if (!archiveAbs.startsWith(`${archiveRoot}${path.sep}`)) {
    const msg = `Refusing unsafe archive destination: ${archiveRel}`;
    if (asJson) {
      process.stdout.write(`${JSON.stringify({ command: "archive", ok: false, error: msg }, null, 2)}\n`);
    } else {
      process.stderr.write(`Error: ${msg}\n`);
    }
    return 1;
  }

  if (existsSync(archiveAbs) && !force) {
    const msg = `Archive destination already exists: ${archiveRel} (use --force to overwrite)`;
    if (asJson) {
      process.stdout.write(`${JSON.stringify({ command: "archive", ok: false, error: msg }, null, 2)}\n`);
    } else {
      process.stderr.write(`Error: ${msg}\n`);
    }
    return 2;
  }

  if (!skipSpecs && deltaRaw !== "" && existsSync(specDestAbs) && !force) {
    const msg = `Living spec already exists: ${specDestRel} (use --force to overwrite)`;
    if (asJson) {
      process.stdout.write(`${JSON.stringify({ command: "archive", ok: false, error: msg }, null, 2)}\n`);
    } else {
      process.stderr.write(`Error: ${msg}\n`);
    }
    return 2;
  }

  if (!dryRun) {
    mkdirSync(archiveRoot, { recursive: true });
    let backupAbs: string | null = null;
    try {
      if (force && existsSync(archiveAbs)) {
        backupAbs = path.join(archiveRoot, `.bak-${Date.now()}-${process.pid}-${slug}`);
        renameSync(archiveAbs, backupAbs);
      }
      renameSync(changeDir, archiveAbs);
      if (!skipSpecs && deltaRaw !== "") {
        mkdirSync(path.dirname(specDestAbs), { recursive: true });
        const merged = `<!-- archived-from: ${archiveRel.replace(/\\/g, "/")} -->\n\n${deltaRaw.trim()}\n`;
        writeFileSync(specDestAbs, merged, "utf8");
      }
      if (backupAbs && existsSync(backupAbs)) {
        rmSync(backupAbs, { recursive: true, force: true });
      }
    } catch (err) {
      if (!existsSync(changeDir) && existsSync(archiveAbs)) {
        renameSync(archiveAbs, changeDir);
      }
      if (backupAbs && existsSync(backupAbs) && !existsSync(archiveAbs)) {
        renameSync(backupAbs, archiveAbs);
      }
      const detail = err instanceof Error ? err.message : String(err);
      if (asJson) {
        process.stdout.write(`${JSON.stringify({ command: "archive", ok: false, slug, error: detail }, null, 2)}\n`);
      } else {
        process.stderr.write(`Error archiving '${slug}': ${detail}\n`);
      }
      return 1;
    }
  }

  if (asJson) {
    process.stdout.write(
      `${JSON.stringify(
        {
          command: "archive",
          ok: true,
          mode: "standalone",
          slug,
          dryRun,
          mergedSpec: !skipSpecs && deltaRaw !== "" ? specDestRel.replace(/\\/g, "/") : null,
          archivedTo: archiveRel.replace(/\\/g, "/"),
        },
        null,
        2,
      )}\n`,
    );
  } else {
    const prefix = dryRun ? "[dry-run] Planned archive" : "Archived";
    process.stdout.write(`${prefix} for '${slug}':\n`);
    if (!skipSpecs && deltaRaw !== "") {
      process.stdout.write(`  [merge] ${specDestRel}\n`);
    } else {
      process.stdout.write("  [skip-specs] No living spec written (skip_specs: true or no delta-spec.md)\n");
    }
    process.stdout.write(`  [move] changes/${slug} -> ${archiveRel}\n`);
  }

  return 0;
}
