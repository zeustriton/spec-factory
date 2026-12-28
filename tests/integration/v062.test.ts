import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { evaluateGate } from "../../src/cli/commands/check-gate.js";
import { runInit } from "../../src/cli/commands/init.js";
import { runSync } from "../../src/cli/commands/sync.js";
import { runValidate } from "../../src/cli/commands/validate.js";
import { getInstallHintForPlatform, MCP_TOOLS, SECURITY_SCANNERS } from "../../src/core/engines.js";
import {
  containsUnsafeCmdChars,
  resolveNodeShimScript,
  resolveNpmCliPath,
  spawnCrossPlatform,
} from "../../src/core/platform.js";
import { sha256 } from "../../src/fs/fingerprint.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-v062-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("v0.6.2 cross-platform Windows, Linux, and macOS support", () => {
  it("normalizes CRLF to LF in sha256 and avoids false drift in validate", () => {
    expect(sha256("line1\r\nline2\r\n")).toBe(sha256("line1\nline2\n"));

    const dir = makeTempDir();
    expect(runInit({ tools: "claude", mode: "hybrid", targetDir: dir, toolVersion: "0.6.2" })).toBe(0);

    const agentFile = path.join(dir, ".claude", "agents", "sf-builder.md");
    const claudeFile = path.join(dir, "CLAUDE.md");
    writeFileSync(agentFile, readFileSync(agentFile, "utf8").replace(/\r?\n/g, "\r\n"));
    writeFileSync(claudeFile, readFileSync(claudeFile, "utf8").replace(/\r?\n/g, "\r\n"));

    expect(runValidate({ targetDir: dir })).toBe(0);
  });

  it("reports managed-block files as unchanged during sync when only CRLF differs", () => {
    const dir = makeTempDir();
    expect(runInit({ tools: "claude", mode: "hybrid", targetDir: dir, toolVersion: "0.6.2" })).toBe(0);

    const claudeFile = path.join(dir, "CLAUDE.md");
    writeFileSync(claudeFile, readFileSync(claudeFile, "utf8").replace(/\r?\n/g, "\r\n"));

    expect(runSync({ targetDir: dir, toolVersion: "0.6.2", dryRun: true })).toBe(0);
    expect(runValidate({ targetDir: dir })).toBe(0);
  });

  it("resolves npm-cli.js and executes npm --version via spawnCrossPlatform with shell: false", () => {
    if (process.platform === "win32") {
      const npmCli = resolveNpmCliPath();
      expect(npmCli).not.toBeNull();
      expect(npmCli ? existsSync(npmCli) : false).toBe(true);
    }

    const res = spawnCrossPlatform("npm", ["--version"], { encoding: "utf8", timeout: 10_000 });
    expect(res.error).toBeUndefined();
    expect(res.status).toBe(0);
    expect(res.stdout.trim()).toMatch(/^\d+\.\d+\.\d+/);
  });

  it("extracts JS target from standard npm .cmd shims and blocks traversal escapes", () => {
    const dir = makeTempDir();
    const binDir = path.join(dir, "node_modules", ".bin");
    const targetDir = path.join(dir, "node_modules", "sample-cli");
    mkdirSync(binDir, { recursive: true });
    mkdirSync(targetDir, { recursive: true });

    const scriptPath = path.join(targetDir, "cli.js");
    writeFileSync(scriptPath, "console.log('ok');\n");

    const cmdShim = path.join(binDir, "sample-cli.cmd");
    writeFileSync(cmdShim, `@ECHO off\r\n"%dp0%\\..\\sample-cli\\cli.js" %*\r\n`);
    expect(resolveNodeShimScript(cmdShim)).toBe(scriptPath);

    const escapeShim = path.join(binDir, "escape.cmd");
    const outsideJs = path.join(dir, "evil.js");
    writeFileSync(outsideJs, "console.log('nope');\n");
    writeFileSync(escapeShim, `@ECHO off\r\n"%dp0%\\..\\..\\evil.js" %*\r\n`);
    expect(resolveNodeShimScript(escapeShim)).toBeNull();
  });

  it("detects unsafe cmd.exe metacharacters", () => {
    for (const bad of ["a&b", "a|b", "a>b", "a<b", "a^b", "%PATH%", "!VAR!", 'a"b', "a\nb", "a\rb"]) {
      expect(containsUnsafeCmdChars(bad)).toBe(true);
    }
    for (const ok of ["--version", "changes/v0-6-2", "C:\\Program Files\\node\\npm-cli.js"]) {
      expect(containsUnsafeCmdChars(ok)).toBe(false);
    }
  });

  it("provides OS-aware install hints for SECURITY_SCANNERS and cleans MCP_TOOLS installArgs", () => {
    for (const scanner of SECURITY_SCANNERS) {
      expect(getInstallHintForPlatform(scanner, "darwin")).toContain("brew");
      const winHint = getInstallHintForPlatform(scanner, "win32");
      expect(winHint).not.toContain("brew install");
      expect(winHint.length).toBeGreaterThan(5);
      const linuxHint = getInstallHintForPlatform(scanner, "linux");
      expect(linuxHint.length).toBeGreaterThan(5);
    }

    const cbm = MCP_TOOLS.find((m) => m.id === "codebase-memory-mcp");
    expect(cbm?.installArgs).toBeUndefined();
    const semgrepMcp = MCP_TOOLS.find((m) => m.id === "semgrep-mcp");
    expect(semgrepMcp?.installArgs).not.toContain("--version");
  });

  it("runs npm-audit inside evaluateGate without ENOENT on current platform", () => {
    const dir = makeTempDir();
    const changeDir = path.join(dir, "changes", "demo");
    mkdirSync(changeDir, { recursive: true });
    writeFileSync(path.join(dir, "package-lock.json"), readFileSync(path.resolve("package-lock.json"), "utf8"));
    writeFileSync(path.join(changeDir, "delta-spec.md"), "## ADDED Requirements\n- sample\n");
    writeFileSync(path.join(changeDir, "plan.md"), "# Plan\n");
    writeFileSync(path.join(changeDir, "tasks.md"), "- [x] done\n");
    writeFileSync(path.join(changeDir, "handoff.md"), "**Builder Session**: `builder-1`\n");
    writeFileSync(
      path.join(changeDir, "qa-report.md"),
      "**Reviewer Session**: `reviewer-2`\n**Verdict**: `PASS`\n",
    );
    writeFileSync(path.join(changeDir, "security-checklist.md"), "**Verdict**: `APPROVED`\n");

    const res = evaluateGate(changeDir, { audit: true, projectRoot: dir });
    const npmAudit = res.checks.find((c) => c.name === "npm-audit");
    expect(npmAudit?.passed).toBe(true);
    expect(npmAudit?.detail).not.toContain("ENOENT");
  }, 15_000);
});
