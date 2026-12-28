import { type ExternalToolSpec, getInstallHintForPlatform, UPSTREAM_ENGINES } from "../../core/engines.js";
import { spawnCrossPlatform } from "../../core/platform.js";
import { probeCommand } from "./doctor.js";

export interface BootstrapItem {
  id: string;
  displayName: string;
  installed: boolean;
  installCommand: string;
  action: "already-installed" | "missing" | "installed" | "failed";
}

export interface BootstrapOptions {
  apply?: boolean;
  json?: boolean;
  probeFn?: (command: string, args: string[]) => { available: boolean; detail: string };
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
      installCommand: getInstallHintForPlatform(tool),
      action: status.available ? "already-installed" : "missing",
    };
  });
}

export function runBootstrap(options: BootstrapOptions = {}): number {
  const apply = options.apply ?? false;
  const asJson = options.json ?? false;
  const probeFn = options.probeFn ?? probeCommand;

  const items = evaluateBootstrap(UPSTREAM_ENGINES, probeFn);
  const missing = items.filter((item) => !item.installed);

  if (apply && missing.length > 0) {
    for (const item of missing) {
      const spec = UPSTREAM_ENGINES.find((e) => e.id === item.id);
      if (!spec) continue;
      const [bin, ...args] = spec.installArgs ?? [];
      if (!bin) continue;

      if (!asJson) {
        process.stdout.write(`Installing ${spec.displayName}: ${getInstallHintForPlatform(spec)}\n`);
      }
      const res = spawnCrossPlatform(bin, args, { stdio: asJson ? "pipe" : "inherit", timeout: 180_000 });
      if (!res.error && res.status === 0) {
        item.installed = true;
        item.action = "installed";
      } else {
        item.action = "failed";
      }
    }
  }

  const remainingMissing = items.filter((i) => !i.installed);
  const exitCode = remainingMissing.length === 0 ? 0 : apply ? 1 : 2;

  if (asJson) {
    process.stdout.write(
      `${JSON.stringify({ command: "bootstrap", apply, ok: remainingMissing.length === 0, items }, null, 2)}\n`,
    );
  } else {
    process.stdout.write("spec-factory bootstrap — Upstream SDD Engines\n");
    for (const item of items) {
      process.stdout.write(
        `  [${item.action.padEnd(17)}] ${item.displayName.padEnd(16)} ${item.installed ? "ready" : `-> ${item.installCommand}`}\n`,
      );
    }
    if (!apply && remainingMissing.length > 0) {
      process.stdout.write("\nRun 'spec-factory bootstrap --apply' to install missing engines, or run the commands above manually.\n");
    }
  }

  return exitCode;
}
