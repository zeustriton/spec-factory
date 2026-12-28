import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { evaluateGate, runDotnetVulnCheck } from "../../src/cli/commands/check-gate.js";
import { collectDoctorChecks, parseDoctorProfile, runDoctor } from "../../src/cli/commands/doctor.js";
import {
  checkWindowsOrphanMcpProcesses,
  parseDotnetVulnerabilitiesJson,
  parseTasklistPids,
  runDotnetVulnScan,
} from "../../src/core/dotnet.js";
import * as platform from "../../src/core/platform.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-v120-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  vi.restoreAllMocks();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("v1.2.0 core-first doctor profiles and native .NET / Windows support", () => {
  it("parses valid doctor profiles and rejects invalid values", () => {
    expect(parseDoctorProfile(undefined)).toBe("full");
    expect(parseDoctorProfile("core")).toBe("core");
    expect(parseDoctorProfile("SECURITY")).toBe("security");
    expect(parseDoctorProfile("full")).toBe("full");
    expect(() => parseDoctorProfile("minimal")).toThrow(/Invalid doctor profile/);
  });

  it("filters doctor groups cleanly across core, security, and full profiles", () => {
    const dir = makeTempDir();
    vi.spyOn(platform, "spawnCrossPlatform").mockReturnValue({
      status: 0,
      stdout: "git version 2.47.0\n",
      stderr: "",
      pid: 1,
      output: ["", "git version 2.47.0\n", ""],
      signal: null,
    });

    const core = collectDoctorChecks(dir, { profile: "core" });
    const coreGroups = new Set(core.checks.map((c) => c.group));
    expect(coreGroups.has("runtime")).toBe(true);
    expect(coreGroups.has("workspace")).toBe(true);
    expect(coreGroups.has("engine")).toBe(false);
    expect(coreGroups.has("mcp")).toBe(false);
    expect(coreGroups.has("harness")).toBe(false);
    expect(coreGroups.has("scanner")).toBe(false);

    const security = collectDoctorChecks(dir, { profile: "security" });
    const secScanners = security.checks.filter((c) => c.group === "scanner").map((c) => c.name);
    expect(secScanners.sort()).toEqual(["gitleaks", "osv-scanner", "pre-commit", "semgrep", "trivy"]);
    expect(security.checks.some((c) => c.group === "engine" || c.group === "mcp" || c.group === "harness")).toBe(false);

    const full = collectDoctorChecks(dir, { profile: "full" });
    const fullGroups = new Set(full.checks.map((c) => c.group));
    expect(fullGroups.has("engine")).toBe(true);
    expect(fullGroups.has("mcp")).toBe(true);
    expect(fullGroups.has("harness")).toBe(true);
    expect(fullGroups.has("scanner")).toBe(true);
  });

  it("reports .NET diagnostics and Windows orphan MCP PIDs without auto-killing", () => {
    const dir = makeTempDir();
    writeFileSync(path.join(dir, "Sample.csproj"), "<Project Sdk=\"Microsoft.NET.Sdk\"></Project>\n");

    const spy = vi.spyOn(platform, "spawnCrossPlatform").mockImplementation((cmd) => {
      if (cmd === "tasklist") {
        return {
          status: 0,
          stdout: '"codebase-memory-mcp.exe","1234","Console","1","85,120 K"\r\n"codebase-memory-mcp.exe","5678","Console","1","42,000 K"\r\n',
          stderr: "",
          pid: 1,
          output: [],
          signal: null,
        };
      }
      if (cmd === "csharp-ls") {
        return {
          status: 1,
          stdout: "",
          stderr: "not found",
          pid: 1,
          output: [],
          signal: null,
          error: Object.assign(new Error("ENOENT"), { code: "ENOENT" }),
        };
      }
      return {
        status: 0,
        stdout: "8.0.400\n",
        stderr: "",
        pid: 1,
        output: [],
        signal: null,
      };
    });

    const outChunks: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      outChunks.push(String(chunk));
      return true;
    });

    const exit = runDoctor({ profile: "core", targetDir: dir });
    expect(exit).toBe(0);
    const output = outChunks.join("");
    expect(output).toContain("spec-factory doctor (profile: core)");
    expect(output).toContain("dotnet");
    expect(output).toContain("csharp-ls");
    expect(output).toContain("0 external tools required");

    // Verify no kill command was ever spawned (LLM06)
    const calledCommands = spy.mock.calls.map(([cmd]) => cmd);
    expect(calledCommands).not.toContain("taskkill");
    expect(calledCommands).not.toContain("Stop-Process");
    if (process.platform === "win32") {
      expect(output).toContain("cbm-orphans");
      expect(output).toContain("Stop-Process -Name codebase-memory-mcp");
    }
  });

  it("parses NuGet vulnerability JSON across topLevel and transitive packages and rejects non-objects", () => {
    const sample = JSON.stringify({
      projects: [
        {
          frameworks: [
            {
              topLevelPackages: [
                { vulnerabilities: [{ severity: "Critical" }, { severity: "Moderate" }] },
              ],
              transitivePackages: [
                { vulnerabilities: [{ severity: "High" }, { severity: "Low" }] },
              ],
            },
          ],
        },
      ],
    });
    expect(parseDotnetVulnerabilitiesJson(sample)).toEqual({
      total: 4,
      critical: 1,
      high: 1,
      moderate: 1,
      low: 1,
      unknown: 0,
    });
    expect(parseDotnetVulnerabilitiesJson("{}")).toEqual({
      total: 0,
      critical: 0,
      high: 0,
      moderate: 0,
      low: 0,
      unknown: 0,
    });
    expect(() => parseDotnetVulnerabilitiesJson("[]")).toThrow(/Invalid dotnet vulnerability JSON/);
    expect(() => parseDotnetVulnerabilitiesJson("null")).toThrow(/Invalid dotnet vulnerability JSON/);
    expect(() => parseDotnetVulnerabilitiesJson('{"projects":"oops"}')).toThrow(/projects must be an array/);
    expect(() => parseDotnetVulnerabilitiesJson('{"projects":[null]}')).toThrow(/project entry must be an object/);
    expect(() =>
      parseDotnetVulnerabilitiesJson(
        JSON.stringify({
          version: 1,
          problems: [{ level: "error", text: "Failed to retrieve vulnerability data" }],
          projects: [],
        }),
      ),
    ).toThrow(/Failed to retrieve vulnerability data/);
    expect(
      parseDotnetVulnerabilitiesJson(
        JSON.stringify({
          projects: [{ frameworks: [{ topLevelPackages: [{ vulnerabilities: [{ severity: "Severe" }, {}] }] }] }],
        }),
      ),
    ).toEqual({
      total: 2,
      critical: 0,
      high: 0,
      moderate: 0,
      low: 0,
      unknown: 2,
    });
  });

  it("parses Windows tasklist CSV PIDs safely and skips non-win32 platforms", () => {
    const csv = [
      'INFO: No tasks are running which match the specified criteria.',
      '"codebase-memory-mcp.exe","4096","Console","1","102,400 K"',
      '"other-process.exe","9999","Console","1","10,000 K"',
      '"CODEBASE-MEMORY-MCP.EXE","0","Console","1","1,000 K"',
      '"CODEBASE-MEMORY-MCP.EXE","8192","Console","1","55,000 K"',
    ].join("\r\n");
    expect(parseTasklistPids(csv)).toEqual([4096, 8192]);
    expect(checkWindowsOrphanMcpProcesses("linux")).toEqual({ checked: false, pids: [] });
  });

  it("handles dotnet-vuln pass, critical/high fail, ENOENT skip, non-zero exit fail, and empty/invalid JSON", () => {
    const dir = makeTempDir();
    const spawnSpy = vi.spyOn(platform, "spawnCrossPlatform");

    // ENOENT -> clean skip
    spawnSpy.mockReturnValueOnce({
      status: null,
      stdout: "",
      stderr: "",
      pid: 0,
      output: [],
      signal: null,
      error: Object.assign(new Error("spawn dotnet ENOENT"), { code: "ENOENT" }),
    });
    expect(runDotnetVulnScan(dir)).toEqual({ kind: "skipped", detail: "dotnet SDK not installed on PATH" });

    // Non-zero exit with empty stdout -> fail closed with sanitized stderr
    spawnSpy.mockReturnValueOnce({
      status: 1,
      stdout: "",
      stderr: "error NU1100:\x1b[31m Unable to resolve\r\nRestore required",
      pid: 1,
      output: [],
      signal: null,
    });
    const failed = runDotnetVulnCheck(dir);
    expect(failed.passed).toBe(false);
    expect(failed.detail).toContain("exit 1");
    expect(failed.detail).toContain("NU1100");
    expect(failed.detail).not.toContain("\x1b");
    expect(failed.detail).not.toContain("[31m");

    // Exit 0 with NuGet schema v1 error problem -> fail closed
    spawnSpy.mockReturnValueOnce({
      status: 0,
      stdout: JSON.stringify({
        version: 1,
        problems: [{ level: "error", text: "Unable to load service index" }],
        projects: [],
      }),
      stderr: "",
      pid: 1,
      output: [],
      signal: null,
    });
    const problem = runDotnetVulnCheck(dir);
    expect(problem.passed).toBe(false);
    expect(problem.detail).toContain("Unable to load service index");

    // Exit 0 with unknown severity -> fail closed
    spawnSpy.mockReturnValueOnce({
      status: 0,
      stdout: JSON.stringify({
        projects: [{ frameworks: [{ topLevelPackages: [{ vulnerabilities: [{ severity: "Severe" }] }] }] }],
      }),
      stderr: "",
      pid: 1,
      output: [],
      signal: null,
    });
    const unknownSev = runDotnetVulnCheck(dir);
    expect(unknownSev.passed).toBe(false);
    expect(unknownSev.detail).toContain("1 unknown-severity");

    // Exit 0 with empty stdout -> fail closed
    spawnSpy.mockReturnValueOnce({
      status: 0,
      stdout: "   \n",
      stderr: "",
      pid: 1,
      output: [],
      signal: null,
    });
    const empty = runDotnetVulnCheck(dir);
    expect(empty.passed).toBe(false);
    expect(empty.detail).toContain("Empty JSON");

    // Exit 0 with invalid JSON -> fail closed
    spawnSpy.mockReturnValueOnce({
      status: 0,
      stdout: "not-json",
      stderr: "bad format",
      pid: 1,
      output: [],
      signal: null,
    });
    const invalid = runDotnetVulnCheck(dir);
    expect(invalid.passed).toBe(false);
    expect(invalid.detail).toContain("Unable to parse JSON");

    // Exit 0 with High transitive vuln -> fail
    spawnSpy.mockReturnValueOnce({
      status: 0,
      stdout: JSON.stringify({
        projects: [{ frameworks: [{ transitivePackages: [{ vulnerabilities: [{ severity: "High" }] }] }] }],
      }),
      stderr: "",
      pid: 1,
      output: [],
      signal: null,
    });
    const vuln = runDotnetVulnCheck(dir);
    expect(vuln.passed).toBe(false);
    expect(vuln.detail).toContain("0 critical, 1 high, and 0 unknown-severity");

    // Exit 0 with only Moderate -> pass
    spawnSpy.mockReturnValueOnce({
      status: 0,
      stdout: JSON.stringify({
        projects: [{ frameworks: [{ topLevelPackages: [{ vulnerabilities: [{ severity: "Moderate" }] }] }] }],
      }),
      stderr: "",
      pid: 1,
      output: [],
      signal: null,
    });
    const modOnly = runDotnetVulnCheck(dir);
    expect(modOnly.passed).toBe(true);
    expect(modOnly.detail).toContain("0 high/critical NuGet vulnerabilities (1 total)");
  });

  it("invokes dotnet-vuln inside evaluateGate only when a .NET project is detected", () => {
    const jsDir = makeTempDir();
    const jsChange = path.join(jsDir, "changes", "docs-only");
    mkdirSync(jsChange, { recursive: true });
    writeFileSync(
      path.join(jsChange, "delta-spec.md"),
      "---\ntier: trivial\nskip_specs: true\n---\n# Trivial\n",
    );
    writeFileSync(path.join(jsChange, "handoff.md"), "# Done\n**Summary**: Updated docs\n");

    const spy = vi.spyOn(platform, "spawnCrossPlatform").mockImplementation((cmd) => {
      if (cmd === "dotnet") {
        return {
          status: 0,
          stdout: JSON.stringify({ projects: [] }),
          stderr: "",
          pid: 1,
          output: [],
          signal: null,
        };
      }
      return {
        status: null,
        stdout: "",
        stderr: "",
        pid: 0,
        output: [],
        signal: null,
        error: Object.assign(new Error("ENOENT"), { code: "ENOENT" }),
      };
    });

    const jsGate = evaluateGate(jsChange, { audit: true, projectRoot: jsDir, changedFiles: ["README.md"] });
    expect(jsGate.checks.some((c) => c.name === "dotnet-vuln")).toBe(false);

    const netDir = makeTempDir();
    writeFileSync(path.join(netDir, "App.sln"), "");
    const netChange = path.join(netDir, "changes", "net-doc");
    mkdirSync(netChange, { recursive: true });
    writeFileSync(
      path.join(netChange, "delta-spec.md"),
      "---\ntier: trivial\nskip_specs: true\n---\n# Trivial\n",
    );
    writeFileSync(path.join(netChange, "handoff.md"), "# Done\n**Summary**: Updated docs\n");

    const netGate = evaluateGate(netChange, { audit: true, projectRoot: netDir, changedFiles: ["README.md"] });
    expect(netGate.checks.find((c) => c.name === "dotnet-vuln")?.passed).toBe(true);
    expect(spy.mock.calls.some(([cmd]) => cmd === "dotnet")).toBe(true);
  });

  it("keeps codebase-memory-guide.md aligned with native .NET / Windows diagnostics", () => {
    const repoRoot = process.cwd();
    const coreGuide = readFileSync(path.join(repoRoot, "core", "templates", "codebase-memory-guide.md"), "utf8");
    const syncedGuide = readFileSync(
      path.join(repoRoot, ".spec-factory", "templates", "codebase-memory-guide.md"),
      "utf8",
    );
    expect(coreGuide).toContain("csharp-ls");
    expect(coreGuide).toContain("dotnet list package --vulnerable --include-transitive");
    expect(coreGuide).toContain("spec-factory doctor --profile core");
    expect(coreGuide).toContain("Stop-Process -Name codebase-memory-mcp");
    expect(syncedGuide.replace(/\r\n/g, "\n")).toBe(coreGuide.replace(/\r\n/g, "\n"));
  });
});
