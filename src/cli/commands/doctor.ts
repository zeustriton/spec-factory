import { getInstallHintForPlatform, MCP_TOOLS, SECURITY_SCANNERS, UPSTREAM_ENGINES } from "../../core/engines.js";
import { spawnCrossPlatform } from "../../core/platform.js";

export interface DoctorCheck {
  name: string;
  group: "runtime" | "engine" | "mcp" | "harness" | "scanner";
  available: boolean;
  detail: string;
  installHint?: string;
}

export interface DoctorOptions {
  json?: boolean;
}

export function probeCommand(
  command: string,
  args: string[] = ["--version"],
): { available: boolean; detail: string } {
  const result = spawnCrossPlatform(command, args, { encoding: "utf8", timeout: 5000 });
  if (result.error || result.status !== 0) {
    return { available: false, detail: "not found on PATH" };
  }
  const firstLine = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim().split(/\r?\n/)[0] ?? "available";
  return { available: true, detail: firstLine.slice(0, 80) };
}

export function collectDoctorChecks(): DoctorCheck[] {
  const nodeMajor = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);
  const checks: DoctorCheck[] = [
    {
      name: "node",
      group: "runtime",
      available: nodeMajor >= 20,
      detail: `v${process.versions.node}${nodeMajor >= 20 ? "" : " (requires >=20)"}`,
    },
    { name: "git", group: "runtime", ...probeCommand("git") },
  ];

  for (const engine of UPSTREAM_ENGINES) {
    const probe = probeCommand(engine.command, engine.versionArgs);
    checks.push({
      name: engine.id,
      group: "engine",
      ...probe,
      ...(probe.available ? {} : { installHint: getInstallHintForPlatform(engine) }),
    });
  }

  for (const harness of ["claude", "opencode", "codex", "cursor", "orca"] as const) {
    checks.push({ name: harness, group: "harness", ...probeCommand(harness) });
  }

  for (const mcp of MCP_TOOLS) {
    const probe = probeCommand(mcp.command, mcp.versionArgs);
    checks.push({
      name: mcp.id,
      group: "mcp",
      ...probe,
      ...(probe.available ? {} : { installHint: getInstallHintForPlatform(mcp) }),
    });
  }

  for (const scanner of SECURITY_SCANNERS) {
    const probe = probeCommand(scanner.command, scanner.versionArgs);
    checks.push({
      name: scanner.id,
      group: "scanner",
      ...probe,
      ...(probe.available ? {} : { installHint: getInstallHintForPlatform(scanner) }),
    });
  }

  return checks;
}

export function runDoctor(options: DoctorOptions = {}): number {
  const checks = collectDoctorChecks();
  const nodeOk = checks.find((c) => c.name === "node")?.available ?? false;

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ command: "doctor", ok: nodeOk, checks }, null, 2)}\n`);
  } else {
    process.stdout.write("spec-factory doctor\n");
    const sections: Array<{ group: DoctorCheck["group"]; title: string }> = [
      { group: "runtime", title: "Runtime" },
      { group: "engine", title: "Upstream SDD Engines (orchestrated)" },
      { group: "mcp", title: "MCP & Codebase Intelligence" },
      { group: "harness", title: "AI Coding Harnesses" },
      { group: "scanner", title: "Security & Perf Scanners" },
    ];
    for (const section of sections) {
      process.stdout.write(`\n${section.title}:\n`);
      for (const check of checks.filter((c) => c.group === section.group)) {
        const icon = check.available ? "OK" : "--";
        const hint = check.installHint ? `  -> install: ${check.installHint}` : "";
        process.stdout.write(`  [${icon}] ${check.name.padEnd(13)} ${check.detail}${hint}\n`);
      }
    }
  }

  return nodeOk ? 0 : 1;
}
