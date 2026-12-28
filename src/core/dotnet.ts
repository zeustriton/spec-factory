import { spawnCrossPlatform } from "./platform.js";

export interface DotnetVulnSummary {
  total: number;
  critical: number;
  high: number;
  moderate: number;
  low: number;
  unknown: number;
}

interface DotnetProblemEntry {
  level?: string;
  text?: string;
}

interface DotnetVulnEntry {
  severity?: string;
}

interface DotnetPackageEntry {
  vulnerabilities?: DotnetVulnEntry[];
}

interface DotnetFrameworkEntry {
  topLevelPackages?: DotnetPackageEntry[];
  transitivePackages?: DotnetPackageEntry[];
}

interface DotnetProjectEntry {
  frameworks?: DotnetFrameworkEntry[];
}

function assertObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Invalid dotnet vulnerability JSON payload (${label} must be an object)`);
  }
  return value as Record<string, unknown>;
}

function assertOptionalArray(value: unknown, label: string): unknown[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new Error(`Invalid dotnet vulnerability JSON payload (${label} must be an array)`);
  }
  return value;
}

export function parseDotnetVulnerabilitiesJson(raw: string): DotnetVulnSummary {
  const parsed: unknown = JSON.parse(raw);
  const root = assertObject(parsed, "root");

  const problems = assertOptionalArray(root.problems, "problems");
  const errorTexts: string[] = [];
  for (const item of problems) {
    const problem = assertObject(item, "problem entry") as DotnetProblemEntry;
    if ((problem.level ?? "").trim().toLowerCase() === "error") {
      errorTexts.push((problem.text ?? "unspecified error").trim());
    }
  }
  if (errorTexts.length > 0) {
    throw new Error(`dotnet vulnerability scan reported error(s): ${errorTexts.join("; ")}`);
  }

  const summary: DotnetVulnSummary = {
    total: 0,
    critical: 0,
    high: 0,
    moderate: 0,
    low: 0,
    unknown: 0,
  };

  for (const projItem of assertOptionalArray(root.projects, "projects")) {
    const project = assertObject(projItem, "project entry") as DotnetProjectEntry;
    for (const fwItem of assertOptionalArray(project.frameworks, "frameworks")) {
      const fw = assertObject(fwItem, "framework entry") as DotnetFrameworkEntry;
      const packages = [
        ...assertOptionalArray(fw.topLevelPackages, "topLevelPackages"),
        ...assertOptionalArray(fw.transitivePackages, "transitivePackages"),
      ];
      for (const pkgItem of packages) {
        const pkg = assertObject(pkgItem, "package entry") as DotnetPackageEntry;
        for (const vulnItem of assertOptionalArray(pkg.vulnerabilities, "vulnerabilities")) {
          const vuln = assertObject(vulnItem, "vulnerability entry") as DotnetVulnEntry;
          summary.total += 1;
          const sev = typeof vuln.severity === "string" ? vuln.severity.trim().toLowerCase() : "";
          if (sev === "critical") summary.critical += 1;
          else if (sev === "high") summary.high += 1;
          else if (sev === "moderate") summary.moderate += 1;
          else if (sev === "low") summary.low += 1;
          else summary.unknown += 1;
        }
      }
    }
  }

  return summary;
}

const TASKLIST_CBM_REGEX = /^"codebase-memory-mcp\.exe","(\d+)"/i;

export function parseTasklistPids(csvOutput: string): number[] {
  const pids: number[] = [];
  for (const line of csvOutput.split(/\r?\n/)) {
    const match = TASKLIST_CBM_REGEX.exec(line.trim());
    if (match?.[1]) {
      const pid = Number.parseInt(match[1], 10);
      if (Number.isInteger(pid) && pid > 0) {
        pids.push(pid);
      }
    }
  }
  return pids;
}

export function checkWindowsOrphanMcpProcesses(
  platform: NodeJS.Platform = process.platform,
): { checked: boolean; pids: number[] } {
  if (platform !== "win32") {
    return { checked: false, pids: [] };
  }

  const res = spawnCrossPlatform(
    "tasklist",
    ["/FI", "IMAGENAME eq codebase-memory-mcp.exe", "/FO", "CSV", "/NH"],
    { encoding: "utf8", timeout: 5_000 },
  );

  if (res.error || res.status !== 0) {
    return { checked: false, pids: [] };
  }

  return { checked: true, pids: parseTasklistPids(res.stdout || "") };
}

export type DotnetVulnScanResult =
  | { kind: "skipped"; detail: string }
  | { kind: "ok"; summary: DotnetVulnSummary }
  | { kind: "error"; status: number | null; stdout: string; stderr: string; message?: string };

export function runDotnetVulnScan(projectRoot: string): DotnetVulnScanResult {
  const proc = spawnCrossPlatform(
    "dotnet",
    ["list", "package", "--vulnerable", "--include-transitive", "--format", "json"],
    {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: 60_000,
      maxBuffer: 10 * 1024 * 1024,
    },
  );

  if (proc.error) {
    const code = (proc.error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return { kind: "skipped", detail: "dotnet SDK not installed on PATH" };
    }
    return {
      kind: "error",
      status: proc.status,
      stdout: proc.stdout || "",
      stderr: proc.stderr || "",
      message: `Failed to execute dotnet: ${proc.error.message}`,
    };
  }

  const stdout = proc.stdout || "";
  const stderr = proc.stderr || "";

  if (proc.status !== 0) {
    return { kind: "error", status: proc.status, stdout, stderr };
  }

  if (!stdout.trim()) {
    return {
      kind: "error",
      status: proc.status,
      stdout,
      stderr,
      message: "Empty JSON output from 'dotnet list package --vulnerable --format json'",
    };
  }

  try {
    const summary = parseDotnetVulnerabilitiesJson(stdout);
    return { kind: "ok", summary };
  } catch (err) {
    return {
      kind: "error",
      status: proc.status,
      stdout,
      stderr,
      ...(err instanceof Error &&
      (err.message.startsWith("dotnet vulnerability scan reported error") ||
        err.message.startsWith("Invalid dotnet vulnerability JSON payload"))
        ? { message: err.message }
        : {}),
    };
  }
}
