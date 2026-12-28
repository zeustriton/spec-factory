import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { detectDotnetProject, renderManagedGuide } from "../../src/adapters/render.js";
import { evaluateGate } from "../../src/cli/commands/check-gate.js";
import { runInit } from "../../src/cli/commands/init.js";
import { loadCore } from "../../src/core/loader.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-v06-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("v0.6.0 auto .NET detection, multi-stack check-gate, and release alignment", () => {
  it("detects .NET projects via *.sln, *.slnx, or *.csproj and ignores non-.NET dirs", () => {
    const nonDotnet = makeTempDir();
    writeFileSync(path.join(nonDotnet, "package.json"), "{}");
    expect(detectDotnetProject(nonDotnet)).toBe(false);

    const dotnetRoot = makeTempDir();
    writeFileSync(path.join(dotnetRoot, "App.sln"), "");
    expect(detectDotnetProject(dotnetRoot)).toBe(true);

    const dotnetNested = makeTempDir();
    mkdirSync(path.join(dotnetNested, "src", "Api"), { recursive: true });
    writeFileSync(path.join(dotnetNested, "src", "Api", "Api.csproj"), "<Project />");
    expect(detectDotnetProject(dotnetNested)).toBe(true);
  });

  it("injects inline .NET caveats only when isDotnet is true", () => {
    const core = loadCore();
    const defaultGuide = renderManagedGuide(core, "hybrid");
    expect(defaultGuide).not.toContain("No Roslyn semantics");

    const dotnetDir = makeTempDir();
    writeFileSync(path.join(dotnetDir, "Service.csproj"), "<Project />");
    const code = runInit({
      tools: "claude,codex",
      mode: "hybrid",
      targetDir: dotnetDir,
      toolVersion: "0.6.0",
    });
    expect(code).toBe(0);
    const claudeMd = readFileSync(path.join(dotnetDir, "CLAUDE.md"), "utf8");
    const agentsMd = readFileSync(path.join(dotnetDir, "AGENTS.md"), "utf8");
    expect(claudeMd).toContain("No Roslyn semantics");
    expect(agentsMd).toContain("search_code");
    expect(existsSync(path.join(dotnetDir, ".spec-factory", "templates", "codebase-memory-guide.md"))).toBe(true);
  });

  it("accepts both '**Reviewer Session**:' and '**Reviewer Session ID**:' in check-gate", () => {
    const dir = makeTempDir();
    const changeDir = path.join(dir, "changes", "sample");
    mkdirSync(changeDir, { recursive: true });
    writeFileSync(path.join(changeDir, "delta-spec.md"), "## ADDED Requirements\n- sample\n");
    writeFileSync(path.join(changeDir, "plan.md"), "# Plan\n");
    writeFileSync(path.join(changeDir, "tasks.md"), "- [x] done\n");
    writeFileSync(path.join(changeDir, "handoff.md"), "**From Role**: `builder`\n");
    writeFileSync(
      path.join(changeDir, "qa-report.md"),
      "**Reviewer Session ID**: `abc-123-independent`\n**Verdict**: `PASS`\n",
    );
    writeFileSync(path.join(changeDir, "security-checklist.md"), "**Verdict**: `APPROVED`\n");

    const result = evaluateGate(changeDir, { audit: false, projectRoot: dir });
    expect(result.ok).toBe(true);
    expect(result.checks.find((c) => c.name === "qa-independence")?.passed).toBe(true);
  });

  it("reports package.json as a valid semver version", () => {
    const pkg = JSON.parse(readFileSync(path.resolve("package.json"), "utf8")) as { version: string };
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
