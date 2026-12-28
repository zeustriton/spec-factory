import { ALL_ENGINE_IDS, findEngineById, getInstallHintForPlatform } from "../../core/engines.js";
import { spawnCrossPlatform } from "../../core/platform.js";
import { probeCommand } from "./doctor.js";

export interface DelegateOptions {
  engine: string;
  args: string[];
  probeFn?: (command: string, args: string[]) => { available: boolean; detail: string };
}

export function runDelegate(options: DelegateOptions): number {
  const spec = findEngineById(options.engine);
  if (!spec) {
    process.stderr.write(
      `Error: Unknown upstream engine '${options.engine}'. Valid values: ${ALL_ENGINE_IDS.join(", ")}\n`,
    );
    return 1;
  }

  const probeFn = options.probeFn ?? probeCommand;
  const check = probeFn(spec.command, spec.versionArgs);
  if (!check.available) {
    process.stderr.write(
      `Error: '${spec.displayName}' (${spec.command}) is not installed on PATH.\n` +
        `Install it with:\n  ${getInstallHintForPlatform(spec)}\n` +
        `Or run: spec-factory bootstrap --apply\n`,
    );
    return 1;
  }

  const result = spawnCrossPlatform(spec.command, options.args, {
    stdio: "inherit",
  });

  if (result.error) {
    process.stderr.write(`Error running '${spec.command}': ${result.error.message}\n`);
    return 1;
  }

  return result.status ?? 1;
}
