import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { evaluateGate } from "../../src/cli/commands/check-gate.js";
import { runInit } from "../../src/cli/commands/init.js";
import { runSync } from "../../src/cli/commands/sync.js";
import { runValidate } from "../../src/cli/commands/validate.js";
import { readManifest } from "../../src/fs/fingerprint.js";
import { upsertManagedBlock } from "../../src/fs/managed-block.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-v061-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("v0.6.1 adversarial hardening", () => {
  it("rejects unfilled template verdicts and unchecked security items in check-gate", () => {
    const dir = makeTempDir();
    const changeDir = path.join(dir, "changes", "blank");
    mkdirSync(changeDir, { recursive: true });
    writeFileSync(path.join(changeDir, "delta-spec.md"), "## ADDED Requirements\n- sample\n");
    writeFileSync(path.join(changeDir, "plan.md"), "# Plan\n");
    writeFileSync(path.join(changeDir, "tasks.md"), "- [x] done\n");
    writeFileSync(path.join(changeDir, "handoff.md"), "**Builder Session**: `same-id`\n");
    writeFileSync(
      path.join(changeDir, "qa-report.md"),
      "**Reviewer Session**: `same-id`\n**Verdict**: `PASS` | `FAIL`\n",
    );
    writeFileSync(
      path.join(changeDir, "security-checklist.md"),
      "**Verdict**: `APPROVED` | `BLOCKED`\n- [ ] **A01**: unchecked\n",
    );

    const res = evaluateGate(changeDir, { audit: false, projectRoot: dir });
    expect(res.ok).toBe(false);
    expect(res.checks.find((c) => c.name === "qa-verdict")?.passed).toBe(false);
    expect(res.checks.find((c) => c.name === "qa-independence")?.passed).toBe(false);
    expect(res.checks.find((c) => c.name === "security-verdict")?.passed).toBe(false);
    expect(res.checks.find((c) => c.name === "security-blockers")?.passed).toBe(false);
  });

  it("allows user-authored rules outside the managed block without triggering validate drift", () => {
    const dir = makeTempDir();
    expect(runInit({ tools: "claude", mode: "hybrid", targetDir: dir, toolVersion: "0.6.1" })).toBe(0);
    const claudePath = path.join(dir, "CLAUDE.md");
    const current = readFileSync(claudePath, "utf8");
    writeFileSync(claudePath, `# My Custom Rules\nAlways use pnpm.\n\n${current}\n## Extra Notes\nKeep PRs tiny.\n`);

    expect(runValidate({ targetDir: dir })).toBe(0);
  });

  it("preserves withHooks in manifest.json across sync", () => {
    const dir = makeTempDir();
    expect(
      runInit({ tools: "claude", mode: "hybrid", withHooks: true, targetDir: dir, toolVersion: "0.6.1" }),
    ).toBe(0);
    expect(readManifest(dir)?.withHooks).toBe(true);
    expect(runSync({ targetDir: dir, toolVersion: "0.6.1" })).toBe(0);
    expect(readManifest(dir)?.withHooks).toBe(true);
    expect(readManifest(dir)?.hashes[".pre-commit-config.yaml"]).toBeDefined();
    expect(readFileSync(path.join(dir, ".semgrepignore"), "utf8")).toContain("bin/");
    expect(readFileSync(path.join(dir, ".semgrepignore"), "utf8")).toContain(".venv/");
  });

  it("handles $ characters safely inside upsertManagedBlock", () => {
    const initial = upsertManagedBlock(null, "first");
    const updated = upsertManagedBlock(initial, "price is $& and $$100");
    expect(updated).toContain("price is $& and $$100");
  });

  it("tracks package.json as valid semver and fixes README Node badge", () => {
    const pkg = JSON.parse(readFileSync(path.resolve("package.json"), "utf8")) as { version: string };
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+$/);
    const readme = readFileSync(path.resolve("README.md"), "utf8");
    expect(readme).not.toContain('alt="Node >=20"');
    expect(readme).toContain('alt="Node 20 plus"');
    expect(existsSync(path.resolve(".spec-factory/templates/handoff.md"))).toBe(true);
  });
});
