import {
  type EngineIntegrationMode,
  getInstallHintForPlatform,
  MCP_TOOLS,
  SECURITY_SCANNERS,
  UPSTREAM_ENGINES,
} from "../../core/engines.js";
import { spawnCrossPlatform } from "../../core/platform.js";
import { detectWorkspaceEngines, type WorkspaceEngineArtifacts } from "../../engines/bridges.js";

export interface DoctorCheck {
  name: string;
  group: "runtime" | "engine" | "workspace" | "mcp" | "harness" | "scanner";
  available: boolean;
  detail: string;
  installHint?: string;
  integrationMode?: EngineIntegrationMode;
  capabilities?: readonly string[];
}

export interface DoctorOptions {
  json?: boolean;
  targetDir?: string;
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

export function collectDoctorChecks(
  targetDir: string = process.cwd(),
): { checks: DoctorCheck[]; workspace: WorkspaceEngineArtifacts } {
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
      ...(engine.integrationMode ? { integrationMode: engine.integrationMode } : {}),
      ...(engine.capabilities ? { capabilities: engine.capabilities } : {}),
      ...(probe.available ? {} : { installHint: getInstallHintForPlatform(engine) }),
    });
  }

  const workspace = detectWorkspaceEngines(targetDir);
  checks.push(
    {
      name: "openspec-ws",
      group: "workspace",
      available: workspace.openspec.detected,
      detail: workspace.openspec.detected
        ? `openspec/ (changes: ${workspace.openspec.hasChangesDir ? "yes" : "no"}, specs: ${workspace.openspec.hasSpecsDir ? "yes" : "no"})`
        : "not initialized in workspace",
    },
    {
      name: "specify-ws",
      group: "workspace",
      available: workspace.specify.detected,
      detail: workspace.specify.detected
        ? `${workspace.specify.rootDir ?? "skills-only"} (${workspace.specify.speckitSkillsCount} speckit-* skills)`
        : "not initialized in workspace",
    },
    {
      name: "bmad-ws",
      group: "workspace",
      available: workspace.bmad.detected,
      detail: workspace.bmad.detected
        ? `${[workspace.bmad.configDir, workspace.bmad.outputDir].filter(Boolean).join(", ")} (${workspace.bmad.uxArtifacts.length} UX artifact(s))`
        : "not initialized in workspace",
    },
  );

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

  return { checks, workspace };
}

export function runDoctor(options: DoctorOptions = {}): number {
  const { checks, workspace } = collectDoctorChecks(options.targetDir);
  const nodeOk = checks.find((c) => c.name === "node")?.available ?? false;

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ command: "doctor", ok: nodeOk, checks, workspace }, null, 2)}\n`);
  } else {
    process.stdout.write("spec-factory doctor\n");
    const sections: Array<{ group: DoctorCheck["group"]; title: string }> = [
      { group: "runtime", title: "Runtime" },
      { group: "engine", title: "Upstream SDD Engines (orchestrated)" },
      { group: "workspace", title: "Workspace Engine Artifacts (detected locally)" },
      { group: "mcp", title: "MCP & Codebase Intelligence" },
      { group: "harness", title: "AI Coding Harnesses" },
      { group: "scanner", title: "Security & Perf Scanners" },
    ];
    for (const section of sections) {
      process.stdout.write(`\n${section.title}:\n`);
      for (const check of checks.filter((c) => c.group === section.group)) {
        const icon = check.available ? "OK" : "--";
        const modeTag = check.integrationMode ? ` [${check.integrationMode}]` : "";
        const hint = check.installHint ? `  -> install: ${check.installHint}` : "";
        process.stdout.write(`  [${icon}] ${check.name.padEnd(13)} ${check.detail}${modeTag}${hint}\n`);
      }
    }
  }

  return nodeOk ? 0 : 1;
}
