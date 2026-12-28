import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runInit } from "../../src/cli/commands/init.js";
import { runSync } from "../../src/cli/commands/sync.js";
import { runValidate } from "../../src/cli/commands/validate.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-cli-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("CLI commands", () => {
  it("validates bundled core/ successfully", () => {
    const code = runValidate({ targetDir: makeTempDir() });
    expect(code).toBe(0);
  });

  it("fails validate with non-zero exit code on invalid role frontmatter", () => {
    const badCore = makeTempDir();
    mkdirSync(path.join(badCore, "roles"), { recursive: true });
    writeFileSync(
      path.join(badCore, "roles/builder.md"),
      `---\nid: builder\nname: Builder\nphase: build\ndescription: Invalid self-approving builder\ncan_write_code: true\ncan_approve_own_work: true\ninputs: [tasks]\noutputs: [code]\nforbidden: [none]\n---\n## Identity\n## Core Mission\n## Critical Rules\n## Handoff\n`,
      "utf8",
    );
    const code = runValidate({ coreDir: badCore, targetDir: badCore });
    expect(code).toBe(1);
  });

  it("detects local edits during validate and sync without force", () => {
    const dir = makeTempDir();
    expect(runInit({ tools: "claude", mode: "hybrid", targetDir: dir, toolVersion: "0.1.0" })).toBe(0);
    expect(runValidate({ targetDir: dir })).toBe(0);

    const rolePath = path.join(dir, ".claude/agents/sf-builder.md");
    writeFileSync(rolePath, "# User modified\n", "utf8");

    expect(runValidate({ targetDir: dir })).toBe(1);
    expect(runSync({ targetDir: dir, toolVersion: "0.1.0" })).toBe(2);
    expect(readFileSync(rolePath, "utf8")).toBe("# User modified\n");

    expect(runSync({ targetDir: dir, force: true, toolVersion: "0.1.0" })).toBe(0);
    expect(readFileSync(rolePath, "utf8")).toContain("sf-builder");
    expect(runValidate({ targetDir: dir })).toBe(0);
  });
});
