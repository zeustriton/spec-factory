import { ALL_ENGINE_IDS, findEngineById, getInstallHintForPlatform } from "../../core/engines.js";
import { spawnCrossPlatform } from "../../core/platform.js";
import { ENGINE_ACTION_ALLOWLIST } from "../../engines/bridges.js";
import { probeCommand } from "./doctor.js";

export interface EngineRunOptions {
  engine: string;
  action: string;
  args: string[];
  probeFn?: (command: string, args: string[]) => { available: boolean; detail: string };
}

export function runEngineAction(options: EngineRunOptions): number {
  const spec = findEngineById(options.engine);
  if (!spec) {
    process.stderr.write(
      `Error: Unknown upstream engine '${options.engine}'. Valid values: ${ALL_ENGINE_IDS.join(", ")}\n`,
    );
    return 1;
  }

  const engineId = spec.id as keyof typeof ENGINE_ACTION_ALLOWLIST;
  const allowed = ENGINE_ACTION_ALLOWLIST[engineId] ?? [];
  const normalizedAction = options.action.trim().toLowerCase();

  if (allowed.length === 0) {
    process.stderr.write(
      `Error: '${spec.displayName}' has no verified action allowlist yet (integrationMode: passthrough).\n` +
        `Use 'spec-factory delegate ${spec.id} ${options.action} ...' once installed.\n`,
    );
    return 1;
  }

  if (!allowed.includes(normalizedAction)) {
    process.stderr.write(
      `Error: Action '${options.action}' is not allowlisted for '${spec.id}'. Allowed actions: ${allowed.join(", ")}\n`,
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

  const res = spawnCrossPlatform(spec.command, [normalizedAction, ...options.args], {
    stdio: "inherit",
  });
  if (res.error) {
    process.stderr.write(`Error running '${spec.command} ${normalizedAction}': ${res.error.message}\n`);
    return 1;
  }
  return res.status ?? 1;
}
