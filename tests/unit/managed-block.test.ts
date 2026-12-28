import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { sha256 } from "../../src/fs/fingerprint.js";
import { MANAGED_END, MANAGED_START, upsertManagedBlock } from "../../src/fs/managed-block.js";
import { applyPlannedFiles } from "../../src/fs/writer.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-unit-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("upsertManagedBlock", () => {
  it("creates wrapped block when file does not exist", () => {
    const out = upsertManagedBlock(null, "Hello factory");
    expect(out).toBe(`${MANAGED_START}\nHello factory\n${MANAGED_END}\n`);
  });

  it("appends without removing existing user text", () => {
    const existing = "# My Project\nCustom rules.\n";
    const out = upsertManagedBlock(existing, "Spec Factory rules");
    expect(out).toContain("# My Project\nCustom rules.");
    expect(out).toContain(`${MANAGED_START}\nSpec Factory rules\n${MANAGED_END}`);
  });

  it("replaces existing block idempotently on repeated runs", () => {
    const first = upsertManagedBlock("# Header\n", "Version 1");
    const second = upsertManagedBlock(first, "Version 2");
    const third = upsertManagedBlock(second, "Version 2");
    expect(second).toContain("Version 2");
    expect(second).not.toContain("Version 1");
    expect(third).toBe(second);
    expect(second.match(new RegExp(MANAGED_START, "g"))?.length).toBe(1);
  });
});

describe("applyPlannedFiles", () => {
  it("does not write files during dryRun", () => {
    const dir = makeTempDir();
    const summary = applyPlannedFiles(
      dir,
      [{ relativePath: "a/test.md", content: "hello", kind: "file" }],
      { dryRun: true },
    );
    expect(summary.results[0]?.action).toBe("create");
    expect(() => readFileSync(path.join(dir, "a/test.md"), "utf8")).toThrow();
  });

  it("detects user edits via SHA-256 fingerprint and skips overwrite without force", () => {
    const dir = makeTempDir();
    const rel = "role.md";
    writeFileSync(path.join(dir, rel), "user customized content", "utf8");

    const summary = applyPlannedFiles(
      dir,
      [{ relativePath: rel, content: "new generated content", kind: "file" }],
      {
        previousManifest: {
          version: "1",
          toolVersion: "0.1.0",
          tools: ["claude"],
          mode: "hybrid",
          hashes: { [rel]: sha256("original generated content") },
        },
      },
    );

    expect(summary.hasConflicts).toBe(true);
    expect(summary.results[0]?.action).toBe("conflict");
    expect(readFileSync(path.join(dir, rel), "utf8")).toBe("user customized content");
  });

  it("refuses path traversal outside target directory", () => {
    const dir = makeTempDir();
    expect(() =>
      applyPlannedFiles(dir, [{ relativePath: "../escape.md", content: "bad", kind: "file" }]),
    ).toThrow(/outside target directory/);
  });
});
