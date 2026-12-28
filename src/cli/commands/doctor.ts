import { detectDotnetProject } from "../../adapters/render.js";
import { checkWindowsOrphanMcpProcesses } from "../../core/dotnet.js";
import {
  type EngineIntegrationMode,
  getInstallHintForPlatform,
  MCP_TOOLS,
  SECURITY_SCANNERS,
  UPSTREAM_ENGINES,
} from "../../core/engines.js";
import { spawnCrossPlatform } from "../../core/platform.js";
import { detectWorkspaceEngines, type WorkspaceEngineArtifacts } from "../../engines/bridges.js";

export type DoctorProfile = "core" | "security" | "full";
export const ALL_DOCTOR_PROFILES: readonly DoctorProfile[] = ["core", "security", "full"];

export interface DoctorCheck {
  name: string;
  group: "runtime" | "dotnet" | "engine" | "workspace" | "mcp" | "harness" | "scanner";
  available: boolean;
  detail: string;
  installHint?: string;
  integrationMode?: EngineIntegrationMode;
  capabilities?: readonly string[];
  required?: boolean;
}

export interface DoctorOptions {
  profile?: string;
  json?: boolean;
  targetDir?: string;
}

export function parseDoctorProfile(raw?: string): DoctorProfile {
  const normalized = (raw ?? "full").trim().toLowerCase();
  if (normalized === "core" || normalized === "security" || normalized === "full") {
    return normalized;
  }
  throw new Error(`Invalid doctor profile '${raw}'. Valid values: ${ALL_DOCTOR_PROFILES.join(", ")}`);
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

const SECURITY_SCANNER_IDS = new Set(["gitleaks", "semgrep", "pre-commit", "osv-scanner", "trivy"]);

export function collectDoctorChecks(
  targetDir: string = process.cwd(),
  options: { profile?: DoctorProfile } = {},
): { checks: DoctorCheck[]; workspace: WorkspaceEngineArtifacts; isDotnet: boolean; profile: DoctorProfile } {
  const profile = options.profile ?? "full";
  const nodeMajor = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);
  const checks: DoctorCheck[] = [
    {
      name: "node",
      group: "runtime",
      available: nodeMajor >= 20,
      required: true,
      detail: `v${process.versions.node}${nodeMajor >= 20 ? "" : " (requires >=20)"}`,
    },
    { name: "git", group: "runtime", required: true, ...probeCommand("git") },
  ];

  const isDotnet = detectDotnetProject(targetDir);
  if (isDotnet) {
    const dotnetProbe = probeCommand("dotnet", ["--version"]);
    checks.push({
      name: "dotnet",
      group: "dotnet",
      ...dotnetProbe,
      required: false,
      ...(dotnetProbe.available
        ? {}
        : {
            installHint:
              process.platform === "win32"
                ? "winget install Microsoft.DotNet.SDK.8"
                : "https://dotnet.microsoft.com/download",
          }),
    });
    const csharpLsProbe = probeCommand("csharp-ls", ["--version"]);
    checks.push({
      name: "csharp-ls",
      group: "dotnet",
      ...csharpLsProbe,
      required: false,
      ...(csharpLsProbe.available
        ? {}
        : { installHint: "dotnet tool install --global csharp-ls  # Roslyn LSP companion" }),
    });
  }

  if (process.platform === "win32") {
    const orphans = checkWindowsOrphanMcpProcesses();
    if (orphans.checked && (isDotnet || orphans.pids.length > 0)) {
      checks.push({
        name: "cbm-orphans",
        group: "dotnet",
        available: orphans.pids.length === 0,
        required: false,
        detail:
          orphans.pids.length === 0
            ? "0 running codebase-memory-mcp.exe process(es)"
            : `${orphans.pids.length} running codebase-memory-mcp.exe PID(s): ${orphans.pids.join(", ")}`,
        ...(orphans.pids.length > 0
          ? { installHint: "Cleanup manually if idle: Stop-Process -Name codebase-memory-mcp" }
          : {}),
      });
    }
  }

  if (profile === "full") {
    for (const engine of UPSTREAM_ENGINES) {
      const probe = probeCommand(engine.command, engine.versionArgs);
      checks.push({
        name: engine.id,
        group: "engine",
        ...probe,
        required: false,
        ...(engine.integrationMode ? { integrationMode: engine.integrationMode } : {}),
        ...(engine.capabilities ? { capabilities: engine.capabilities } : {}),
        ...(probe.available ? {} : { installHint: getInstallHintForPlatform(engine) }),
      });
    }
  }

  const workspace = detectWorkspaceEngines(targetDir);
  checks.push(
    {
      name: "openspec-ws",
      group: "workspace",
      available: workspace.openspec.detected,
      required: false,
      detail: workspace.openspec.detected
        ? `openspec/ (changes: ${workspace.openspec.hasChangesDir ? "yes" : "no"}, specs: ${workspace.openspec.hasSpecsDir ? "yes" : "no"})`
        : "not initialized in workspace",
    },
    {
      name: "specify-ws",
      group: "workspace",
      available: workspace.specify.detected,
      required: false,
      detail: workspace.specify.detected
        ? `${workspace.specify.rootDir ?? "skills-only"} (${workspace.specify.speckitSkillsCount} speckit-* skills)`
        : "not initialized in workspace",
    },
    {
      name: "bmad-ws",
      group: "workspace",
      available: workspace.bmad.detected,
      required: false,
      detail: workspace.bmad.detected
        ? `${[workspace.bmad.configDir, workspace.bmad.outputDir].filter(Boolean).join(", ")} (${workspace.bmad.uxArtifacts.length} UX artifact(s))`
        : "not initialized in workspace",
    },
  );

  if (profile === "full") {
    for (const harness of ["claude", "opencode", "codex", "cursor", "orca"] as const) {
      checks.push({ name: harness, group: "harness", required: false, ...probeCommand(harness) });
    }

    for (const mcp of MCP_TOOLS) {
      const probe = probeCommand(mcp.command, mcp.versionArgs);
      checks.push({
        name: mcp.id,
        group: "mcp",
        ...probe,
        required: false,
        ...(probe.available ? {} : { installHint: getInstallHintForPlatform(mcp) }),
      });
    }
  }

  if (profile === "security" || profile === "full") {
    for (const scanner of SECURITY_SCANNERS) {
      if (profile === "security" && !SECURITY_SCANNER_IDS.has(scanner.id)) continue;
      const probe = probeCommand(scanner.command, scanner.versionArgs);
      checks.push({
        name: scanner.id,
        group: "scanner",
        ...probe,
        required: false,
        ...(probe.available ? {} : { installHint: getInstallHintForPlatform(scanner) }),
      });
    }
  }

  return { checks, workspace, isDotnet, profile };
}

export function runDoctor(options: DoctorOptions = {}): number {
  const profile = parseDoctorProfile(options.profile);
  const { checks, workspace, isDotnet } = collectDoctorChecks(options.targetDir, { profile });
  const nodeOk = checks.find((c) => c.name === "node")?.available ?? false;
  const gitOk = checks.find((c) => c.name === "git")?.available ?? false;

  if (options.json) {
    process.stdout.write(
      `${JSON.stringify({ command: "doctor", ok: nodeOk, profile, isDotnet, coreReady: nodeOk && gitOk, checks, workspace }, null, 2)}\n`,
    );
  } else {
    process.stdout.write(`spec-factory doctor (profile: ${profile})\n`);
    const sections: Array<{ group: DoctorCheck["group"]; title: string }> = [
      { group: "runtime", title: "Runtime (Required)" },
      { group: "dotnet", title: ".NET / C# & Windows Diagnostics (auto-detected)" },
      { group: "engine", title: "Upstream SDD Engines (Optional — orchestrated)" },
      { group: "workspace", title: "Workspace Engine Artifacts (detected locally)" },
      { group: "mcp", title: "MCP & Codebase Intelligence (Optional)" },
      { group: "harness", title: "AI Coding Harnesses (Optional)" },
      { group: "scanner", title: "Security & Perf Scanners (Optional)" },
    ];
    for (const section of sections) {
      const groupChecks = checks.filter((c) => c.group === section.group);
      if (groupChecks.length === 0) continue;
      process.stdout.write(`\n${section.title}:\n`);
      for (const check of groupChecks) {
        const icon = check.available ? "OK" : "--";
        const modeTag = check.integrationMode ? ` [${check.integrationMode}]` : "";
        const hint = check.installHint ? `  -> ${check.installHint}` : "";
        process.stdout.write(`  [${icon}] ${check.name.padEnd(13)} ${check.detail}${modeTag}${hint}\n`);
      }
    }
    process.stdout.write(
      nodeOk && gitOk
        ? "\nCore runtime: READY (node + git) — 0 external tools required for init, sync, validate, new-change, ux, check-gate, archive.\n"
        : "\nCore runtime: missing required node (>=20) or git.\n",
    );
  }

  return nodeOk ? 0 : 1;
}
