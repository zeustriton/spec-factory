import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { renderManagedGuide, renderSecurityHookFiles } from "../../src/adapters/render.js";
import { runInit } from "../../src/cli/commands/init.js";
import { MCP_TOOLS, SECURITY_SCANNERS } from "../../src/core/engines.js";
import { loadCore } from "../../src/core/loader.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-v05-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("v0.5 security hooks, expanded registry, and token optimization", () => {
  it("registers semgrep-mcp, pre-commit, osv-scanner, and trivy", () => {
    expect(MCP_TOOLS.map((m) => m.id)).toEqual(["codebase-memory-mcp", "semgrep-mcp"]);
    const scannerIds = SECURITY_SCANNERS.map((s) => s.id);
    expect(scannerIds).toContain("pre-commit");
    expect(scannerIds).toContain("osv-scanner");
    expect(scannerIds).toContain("trivy");
    expect(scannerIds).toContain("gitleaks");
    expect(scannerIds).toContain("semgrep");
  });

  it("keeps AGENTS.md / CLAUDE.md managed guide compact for low token usage", () => {
    const core = loadCore();
    const guide = renderManagedGuide(core, "hybrid");
    expect(guide.split("\n").length).toBeLessThanOrEqual(20);
    expect(guide).toContain("codebase-memory-mcp");
    expect(guide).toContain("check-gate");
    const dotnetGuide = renderManagedGuide(core, "hybrid", { isDotnet: true });
    expect(dotnetGuide).toContain("codebase-memory-guide.md");
  });

  it("scaffolds on-demand codebase-memory-guide.md with the 3 .NET/C# caveats", () => {
    const dir = makeTempDir();
    const code = runInit({
      tools: "claude",
      mode: "hybrid",
      targetDir: dir,
      toolVersion: "0.1.0",
    });
    expect(code).toBe(0);
    const guidePath = path.join(dir, ".spec-factory", "templates", "codebase-memory-guide.md");
    expect(existsSync(guidePath)).toBe(true);
    const content = readFileSync(guidePath, "utf8");
    expect(content).toContain("Roslyn");
    expect(content).toContain("search_code");
    expect(content).toContain("Memory growth");
    expect(content).toContain("dotnet build");
  });

  it("scaffolds pre-commit hooks without blindly ignoring tests/ in .gitleaks.toml", () => {
    const files = renderSecurityHookFiles();
    expect(files.map((f) => f.relativePath)).toEqual([
      ".pre-commit-config.yaml",
      ".gitleaks.toml",
      ".semgrepignore",
    ]);
    const gitleaks = files.find((f) => f.relativePath === ".gitleaks.toml")?.content ?? "";
    expect(gitleaks).not.toMatch(/paths\s*=\s*\[.*tests/i);

    const dir = makeTempDir();
    const code = runInit({
      tools: "claude",
      mode: "hybrid",
      withHooks: true,
      targetDir: dir,
      toolVersion: "0.1.0",
    });
    expect(code).toBe(0);
    expect(existsSync(path.join(dir, ".pre-commit-config.yaml"))).toBe(true);
    expect(readFileSync(path.join(dir, ".pre-commit-config.yaml"), "utf8")).toContain("p/owasp-top-ten");
  });
});
