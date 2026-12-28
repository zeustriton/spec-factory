import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderSecurityHookFiles } from "../../src/adapters/render.js";
import { formatOsvParseFailureDetail } from "../../src/cli/commands/check-gate.js";
import { runInit } from "../../src/cli/commands/init.js";
import { runNewChange } from "../../src/cli/commands/new-change.js";
import { runValidate } from "../../src/cli/commands/validate.js";
import {
  quoteCmdArg,
  resolveExecutableOnPath,
  resolveNpmCliPath,
  spawnCrossPlatform,
} from "../../src/core/platform.js";
import { applyPlannedFiles } from "../../src/fs/writer.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-v070-"));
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

describe("v0.7.0 developer polish and hardening", () => {
  it("performs transactional preflight in applyPlannedFiles and init (zero partial writes on conflict)", () => {
    const dir = makeTempDir();
    const conflictFile = path.join(dir, "CLAUDE.md");
    const untouchedFile = path.join(dir, "NEW.md");

    // Pre-create a conflicting regular file for init
    const agentPath = path.join(dir, ".claude", "agents", "sf-builder.md");
    mkdirSync(path.dirname(agentPath), { recursive: true });
    writeFileSync(agentPath, "# Custom user agent\n");

    const code = runInit({ tools: "claude", mode: "hybrid", targetDir: dir, toolVersion: "0.7.0" });
    expect(code).toBe(2);
    expect(readFileSync(agentPath, "utf8")).toBe("# Custom user agent\n");
    expect(existsSync(path.join(dir, "specs"))).toBe(false);
    expect(existsSync(path.join(dir, "changes"))).toBe(false);
    expect(existsSync(conflictFile)).toBe(false);
    expect(existsSync(path.join(dir, ".spec-factory", "manifest.json"))).toBe(false);

    // Also verify applyPlannedFiles directly writes neither file on conflict
    const first = path.join(dir, "a.txt");
    writeFileSync(first, "existing");
    const summary = applyPlannedFiles(dir, [
      { relativePath: "NEW.md", content: "should not exist", kind: "file" },
      { relativePath: "a.txt", content: "overwrite attempt", kind: "file" },
    ]);
    expect(summary.hasConflicts).toBe(true);
    expect(existsSync(untouchedFile)).toBe(false);
    expect(readFileSync(first, "utf8")).toBe("existing");
  });

  it("prints a friendly template hint after new-change succeeds", () => {
    const dir = makeTempDir();
    const chunks: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      chunks.push(String(chunk));
      return true;
    });

    const code = runNewChange({ slug: "demo-hint", targetDir: dir });
    expect(code).toBe(0);
    const output = chunks.join("");
    expect(output).toContain(".spec-factory/templates/qa-report.md");
    expect(output).toContain(".spec-factory/templates/security-checklist.md");
  });

  it("updates pinned pre-commit revs to gitleaks v8.30.1 and semgrep v1.190.0", () => {
    const files = renderSecurityHookFiles();
    const preCommit = files.find((f) => f.relativePath === ".pre-commit-config.yaml")?.content ?? "";
    expect(preCommit).toContain("rev: v8.30.1");
    expect(preCommit).toContain("rev: v1.190.0");
  });

  it("sanitizes and truncates stderr in osv-scanner parse failure details", () => {
    const detail = formatOsvParseFailureDetail("network\r\nerror:\t" + "x".repeat(300));
    expect(detail).toContain("stderr: network error:");
    expect(detail).toContain("...");
    expect(detail).not.toMatch(/[\r\n\t]/);
    expect(formatOsvParseFailureDetail("   ")).not.toContain("stderr:");
  });

  it("rejects non-npm-cli.js in env.npm_execpath", () => {
    const dir = makeTempDir();
    const fakePnpm = path.join(dir, "pnpm.cjs");
    writeFileSync(fakePnpm, "// fake pnpm\n");
    const resolved = resolveNpmCliPath(path.join(dir, "nonexistent-node.exe"), {
      npm_execpath: fakePnpm,
      PATH: "",
    });
    expect(resolved).toBeNull();
  });

  it("quotes empty args and escapes trailing backslashes in quoteCmdArg", () => {
    expect(quoteCmdArg("")).toBe('""');
    expect(quoteCmdArg("plain")).toBe("plain");
    expect(quoteCmdArg("C:\\some dir\\")).toBe('"C:\\some dir\\\\"');
  });

  it("skips .ps1 shims and still resolves dotted command names via PATHEXT on Windows", () => {
    const dir = makeTempDir();
    writeFileSync(path.join(dir, "onlyps.ps1"), "Write-Output 'ps1'\n");
    writeFileSync(path.join(dir, "my.tool.cmd"), "@echo off\r\necho ok\r\n");

    expect(resolveExecutableOnPath("onlyps", dir, ".PS1;.CMD", "win32")).toBeNull();
    expect(resolveExecutableOnPath("my.tool", dir, ".CMD", "win32")?.toLowerCase()).toBe(
      path.join(dir, "my.tool.cmd").toLowerCase(),
    );
  });

  it("fails closed on unsafe ComSpec fallback args and handles spaces/parens on Windows", () => {
    if (process.platform !== "win32") return;

    const dir = makeTempDir();
    const toolDir = path.join(dir, "Program Files (x86)", "My Tool");
    mkdirSync(toolDir, { recursive: true });
    const shim = path.join(toolDir, "echo-args.cmd");
    writeFileSync(shim, "@echo off\r\necho %~1\r\n");

    const okRes = spawnCrossPlatform(shim, ["world (1)"], { encoding: "utf8", timeout: 5000 });
    expect(okRes.error).toBeUndefined();
    expect(okRes.status).toBe(0);
    expect(okRes.stdout.trim()).toBe("world (1)");

    const badRes = spawnCrossPlatform(shim, ["safe&whoami"], { encoding: "utf8", timeout: 5000 });
    expect((badRes.error as NodeJS.ErrnoException | undefined)?.code).toBe("EINVAL");
    expect(badRes.stdout).toBe("");
  });

  it("still fails validate when a managed file is tampered with alongside CRLF", () => {
    const dir = makeTempDir();
    expect(runInit({ tools: "claude", mode: "hybrid", targetDir: dir, toolVersion: "0.7.0" })).toBe(0);
    const agentFile = path.join(dir, ".claude", "agents", "sf-builder.md");
    const tampered = `${readFileSync(agentFile, "utf8").replace(/\r?\n/g, "\r\n")}\r\n<!-- tampered -->\r\n`;
    writeFileSync(agentFile, tampered);

    expect(runValidate({ targetDir: dir })).toBe(1);
  });

  it("includes SHA-pinned gitleaks job and strict frontmatter/header draft-skipping logic in CI workflow", () => {
    const ci = readFileSync(path.resolve(".github/workflows/ci.yml"), "utf8");
    expect(ci).toContain("gitleaks/gitleaks-action@e0c47f4f8be36e29cdc102c57e68cb5cbf0e8d1e");
    expect(ci).toContain("fetch-depth: 0");
    expect(ci).toContain("Skipping draft change");
    expect(ci).toContain("windows-latest");
    // Verify anchored frontmatter & header matching (no unanchored grep bypass)
    expect(ci).toContain("/^status:\\s*draft\\s*$/im");
    expect(ci).toContain("text.split(\"\\n\").slice(0, 15)");
    expect(ci).not.toContain("grep -Eqi '^(status:");
  });
});
