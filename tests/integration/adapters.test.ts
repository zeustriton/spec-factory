import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { generateAllPlannedFiles, parseToolSelection } from "../../src/adapters/index.js";
import { loadCore } from "../../src/core/loader.js";
import { sha256 } from "../../src/fs/fingerprint.js";
import { MANAGED_START } from "../../src/fs/managed-block.js";
import { runInit } from "../../src/cli/commands/init.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-adapters-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("parseToolSelection", () => {
  it("expands 'all' to all 5 supported tools", () => {
    expect(parseToolSelection("all")).toEqual(["claude", "opencode", "codex", "cursor", "orca"]);
  });

  it("rejects unknown tool names", () => {
    expect(() => parseToolSelection("claude,unknown")).toThrow(/Unknown tool/);
  });
});

describe("adapters generation", () => {
  it("produces deterministic SHA-256 outputs with zero path collisions across all 5 tools", () => {
    const core = loadCore();
    const first = generateAllPlannedFiles(core, ["claude", "opencode", "codex", "cursor", "orca"], "hybrid", "/tmp/demo");
    const second = generateAllPlannedFiles(core, ["claude", "opencode", "codex", "cursor", "orca"], "hybrid", "/tmp/demo");

    const paths = first.map((f) => f.relativePath);
    expect(new Set(paths).size).toBe(paths.length);

    expect(paths).toContain(".claude/skills/sf-builder/SKILL.md");
    expect(paths).toContain(".opencode/skills/sf-verifier-qa/SKILL.md");
    expect(paths).toContain(".agents/skills/sf-security-release/SKILL.md");
    expect(paths).toContain(".cursor/skills/sf-spec-architect/SKILL.md");
    expect(paths).toContain(".cursor/rules/spec-factory.mdc");
    expect(paths).toContain(".orca/playbooks/worktree-handoff.md");
    expect(paths).toContain(".spec-factory/templates/security-checklist.md");
    expect(paths).toContain(".spec-factory/templates/handoff.md");
    expect(paths).toContain(".spec-factory/templates/perf-thresholds.md");

    const digest1 = sha256(JSON.stringify(first));
    const digest2 = sha256(JSON.stringify(second));
    expect(digest1).toBe(digest2);
  });

  it("preserves existing AGENTS.md content and stays idempotent on repeated init", () => {
    const dir = makeTempDir();
    writeFileSync(path.join(dir, "AGENTS.md"), "# Team Rules\nAlways keep PRs small.\n", "utf8");

    const code1 = runInit({ tools: "opencode,codex,orca", mode: "hybrid", targetDir: dir, toolVersion: "0.1.0" });
    expect(code1).toBe(0);

    const agents1 = readFileSync(path.join(dir, "AGENTS.md"), "utf8");
    expect(agents1).toContain("# Team Rules\nAlways keep PRs small.");
    expect(agents1.match(new RegExp(MANAGED_START, "g"))?.length).toBe(1);

    const code2 = runInit({ tools: "opencode,codex,orca", mode: "hybrid", targetDir: dir, toolVersion: "0.1.0" });
    expect(code2).toBe(0);

    const agents2 = readFileSync(path.join(dir, "AGENTS.md"), "utf8");
    expect(agents2).toBe(agents1);
    expect(agents2.match(new RegExp(MANAGED_START, "g"))?.length).toBe(1);
  });

  it("detects legacy .codex/skills directory without crashing", () => {
    const dir = makeTempDir();
    mkdirSync(path.join(dir, ".codex/skills"), { recursive: true });

    const code = runInit({ tools: "codex", mode: "brownfield", targetDir: dir, toolVersion: "0.1.0" });
    expect(code).toBe(0);
    expect(readFileSync(path.join(dir, ".agents/skills/sf-builder/SKILL.md"), "utf8")).toContain("## Identity");
  });
});
