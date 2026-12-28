import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { spawnCrossPlatform } from "./platform.js";

export type DotnetProjectStyle = "none" | "sdk" | "legacy-framework" | "mixed";

export interface DotnetProjectInfo {
  style: DotnetProjectStyle;
  sdkProjects: string[];
  legacyProjects: string[];
  testProjects: string[];
}

const DOTNET_SCAN_IGNORED_DIRS = new Set(["node_modules", ".git", "dist", "bin", "obj", ".spec-factory", ".specs", "packages"]);
const TEST_PROJECT_CONTENT_REGEX =
  /<IsTestProject>\s*true\s*<\/IsTestProject>|Microsoft\.NET\.Test\.Sdk|xunit|nunit|MSTest\.TestFramework/i;
const TEST_PROJECT_NAME_REGEX = /(tests?|specs?)\.csproj$/i;

export function inspectDotnetProjects(targetDir: string, maxDepth = 2): DotnetProjectInfo {
  const root = path.resolve(targetDir);
  const sdkProjects: string[] = [];
  const legacyProjects: string[] = [];
  const testProjects: string[] = [];

  function scan(dir: string, depth: number): void {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (entry.isFile() && /\.csproj$/i.test(entry.name)) {
        const fullPath = path.join(dir, entry.name);
        const relPath = path.relative(root, fullPath).replace(/\\/g, "/");
        let content = "";
        try {
          content = readFileSync(fullPath, "utf8");
        } catch {
          // Unreadable csproj treated as unknown/legacy
        }
        const isSdk = /<Project\b[^>]*\bSdk\s*=/i.test(content);
        if (isSdk) {
          sdkProjects.push(relPath);
        } else {
          legacyProjects.push(relPath);
        }
        if (TEST_PROJECT_CONTENT_REGEX.test(content) || TEST_PROJECT_NAME_REGEX.test(entry.name)) {
          testProjects.push(relPath);
        }
      }
    }

    if (depth >= maxDepth) return;
    for (const entry of entries) {
      if (!entry.isDirectory() || DOTNET_SCAN_IGNORED_DIRS.has(entry.name)) continue;
      const childPath = path.join(dir, entry.name);
      try {
        if (statSync(childPath).isDirectory()) scan(childPath, depth + 1);
      } catch {
        // Ignore unreadable directories
      }
    }
  }

  scan(root, 0);
  sdkProjects.sort();
  legacyProjects.sort();
  testProjects.sort();

  const style: DotnetProjectStyle =
    sdkProjects.length > 0 && legacyProjects.length > 0
      ? "mixed"
      : sdkProjects.length > 0
        ? "sdk"
        : legacyProjects.length > 0
          ? "legacy-framework"
          : "none";

  return { style, sdkProjects, legacyProjects, testProjects };
}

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
