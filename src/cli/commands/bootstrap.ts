import { createInterface } from "node:readline/promises";
import {
  type ExternalToolSpec,
  getInstallArgsForPlatform,
  getInstallHintForPlatform,
  SECURITY_SCANNERS,
  UPSTREAM_ENGINES,
} from "../../core/engines.js";
import { spawnCrossPlatform } from "../../core/platform.js";
import { probeCommand } from "./doctor.js";

export interface BootstrapItem {
  id: string;
  displayName: string;
  installed: boolean;
  required: boolean;
  installCommand: string;
  action: "already-installed" | "missing" | "installed" | "skipped" | "failed";
}

export interface BootstrapOptions {
  apply?: boolean;
  all?: boolean;
  noPrompt?: boolean;
  json?: boolean;
  probeFn?: (command: string, args: string[]) => { available: boolean; detail: string };
  confirmFn?: (question: string) => Promise<boolean>;
}

export function isAffirmativeAnswer(raw: string): boolean {
  const normalized = raw.trim().toLowerCase();
  return normalized === "y" || normalized === "yes" || normalized === "s" || normalized === "si" || normalized === "sí";
}

export function selectBootstrapTools(includeAll = false): readonly ExternalToolSpec[] {
  return includeAll ? [...UPSTREAM_ENGINES, ...SECURITY_SCANNERS] : UPSTREAM_ENGINES;
}

export function evaluateBootstrap(
  tools: readonly ExternalToolSpec[] = UPSTREAM_ENGINES,
  probeFn: (command: string, args: string[]) => { available: boolean; detail: string } = probeCommand,
): BootstrapItem[] {
  return tools.map((tool) => {
    const status = probeFn(tool.command, tool.versionArgs);
    return {
      id: tool.id,
      displayName: tool.displayName,
      installed: status.available,
      required: tool.required,
      installCommand: getInstallHintForPlatform(tool),
      action: status.available ? "already-installed" : "missing",
    };
  });
}

function installTool(spec: ExternalToolSpec, asJson: boolean): boolean {
  const installArgs = getInstallArgsForPlatform(spec);
  const [bin, ...args] = installArgs ?? [];
  if (!bin) return false;
  if (!asJson) {
    process.stdout.write(`Installing ${spec.displayName}: ${getInstallHintForPlatform(spec)}\n`);
  }
  const res = spawnCrossPlatform(bin, args, { stdio: asJson ? "pipe" : "inherit", timeout: 180_000 });
  return !res.error && res.status === 0;
}

function printBootstrapReport(items: BootstrapItem[], apply: boolean, asJson: boolean, prompted: boolean): number {
  const remainingMissing = items.filter((i) => !i.installed);
  const missingRequired = remainingMissing.filter((i) => i.required);
  const failed = items.some((i) => i.action === "failed");
  const exitCode = failed ? 1 : missingRequired.length === 0 ? 0 : apply ? 1 : 2;

  if (asJson) {
    process.stdout.write(
      `${JSON.stringify({ command: "bootstrap", apply, prompted, ok: missingRequired.length === 0 && !failed, items }, null, 2)}\n`,
    );
  } else {
    process.stdout.write("spec-factory bootstrap — Tools Check\n");
    for (const item of items) {
      const optTag = item.required ? "" : " (optional)";
      process.stdout.write(
        `  [${item.action.padEnd(17)}] ${(item.displayName + optTag).padEnd(30)} ${item.installed ? "ready" : `-> ${item.installCommand}`}\n`,
      );
    }
    if (!apply && !prompted && missingRequired.length > 0) {
      process.stdout.write(
        "\nRun 'spec-factory bootstrap --apply' to install missing tools (or run interactively in a TTY for [y/N] prompts).\n",
      );
    } else if (!apply && !prompted && remainingMissing.length > 0) {
      process.stdout.write("\nAll checked engine targets are ready; missing scanners above are optional/informational.\n");
    }
  }

  return exitCode;
}

export function runBootstrap(options: BootstrapOptions = {}): number {
  const apply = options.apply ?? false;
  const asJson = options.json ?? false;
  const probeFn = options.probeFn ?? probeCommand;
  const tools = selectBootstrapTools(options.all);

  const items = evaluateBootstrap(tools, probeFn);
  const missing = items.filter((item) => !item.installed);

  if (apply && missing.length > 0) {
    for (const item of missing) {
      const spec = tools.find((e) => e.id === item.id);
      if (!spec || !getInstallArgsForPlatform(spec)) continue;
      if (installTool(spec, asJson)) {
        item.installed = true;
        item.action = "installed";
      } else {
        item.action = "failed";
      }
    }
  }

  return printBootstrapReport(items, apply, asJson, false);
}

async function promptYesNo(question: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await rl.question(question);
    return isAffirmativeAnswer(answer);
  } finally {
    rl.close();
  }
}

export async function runBootstrapInteractive(options: BootstrapOptions = {}): Promise<number> {
  const apply = options.apply ?? false;
  const asJson = options.json ?? false;
  const shouldPrompt =
    !apply &&
    !asJson &&
    !options.noPrompt &&
    (options.confirmFn !== undefined || (Boolean(process.stdin.isTTY) && Boolean(process.stdout.isTTY)));

  if (!shouldPrompt) {
    return runBootstrap(options);
  }

  const probeFn = options.probeFn ?? probeCommand;
  const tools = selectBootstrapTools(options.all);
  const items = evaluateBootstrap(tools, probeFn);
  const confirm = options.confirmFn ?? promptYesNo;

  let prompted = false;
  for (const item of items) {
    if (item.installed) continue;
    const spec = tools.find((e) => e.id === item.id);
    if (!spec || !getInstallArgsForPlatform(spec)) continue;
    prompted = true;
    const ok = await confirm(`Install ${spec.displayName} via '${getInstallHintForPlatform(spec)}'? [y/N] `);
    if (!ok) {
      item.action = "skipped";
      continue;
    }
    if (installTool(spec, false)) {
      item.installed = true;
      item.action = "installed";
    } else {
      item.action = "failed";
    }
  }

  return printBootstrapReport(items, apply, asJson, prompted);
}
