import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { evaluateV2Verify } from "../../src/cli/commands/v2.js";

const tempDirs: string[] = [];

function makeSpecDir(content: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-v2-meta-"));
  tempDirs.push(dir);
  mkdirSync(path.join(dir, ".specs"), { recursive: true });
  writeFileSync(path.join(dir, ".specs", "sample.md"), content, "utf8");
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("v2 parseSpecMeta criteria extraction", () => {
  it("returns all criteria bullets in order for a happy-path spec", () => {
    const dir = makeSpecDir(
      [
        "---",
        "id: sample",
        "tier: standard",
        "---",
        "# sample",
        "## Verifiable Criteria (Edge Cases)",
        "- Happy path: first criterion",
        "- Edge case: second criterion",
        "- Edge case: third criterion",
        "## Risks",
        "- None",
      ].join("\n"),
    );
    const res = evaluateV2Verify({ slug: "sample", targetDir: dir, audit: false, changedFiles: [] });
    expect(res.criteria).toEqual([
      "- Happy path: first criterion",
      "- Edge case: second criterion",
      "- Edge case: third criterion",
    ]);
  });

  it("ignores blank lines and the next heading, and supports CRLF", () => {
    const dir = makeSpecDir(
      [
        "---",
        "id: sample",
        "tier: standard",
        "---",
        "## Verifiable Criteria",
        "- First",
        "",
        "- Second",
        "## Risks",
        "- Must not leak",
      ].join("\r\n"),
    );
    const res = evaluateV2Verify({ slug: "sample", targetDir: dir, audit: false, changedFiles: [] });
    expect(res.criteria).toEqual(["- First", "- Second"]);
  });

  it("accepts -, *, and + bullets and ignores horizontal rules and empty bullets", () => {
    const dir = makeSpecDir(
      [
        "---",
        "id: sample",
        "tier: standard",
        "---",
        "## Verifiable Criteria",
        "- Dash criterion",
        "* Star criterion",
        "+ Plus criterion",
        "---",
        "- ",
        "- Last criterion",
        "## Risks",
        "* Must not leak",
      ].join("\n"),
    );
    const res = evaluateV2Verify({ slug: "sample", targetDir: dir, audit: false, changedFiles: [] });
    expect(res.criteria).toEqual([
      "- Dash criterion",
      "* Star criterion",
      "+ Plus criterion",
      "- Last criterion",
    ]);
  });

  it("returns an empty list when the section is absent", () => {
    const dir = makeSpecDir("---\nid: sample\ntier: standard\n---\n# sample\n## Problem\n- Missing criteria\n");
    const res = evaluateV2Verify({ slug: "sample", targetDir: dir, audit: false, changedFiles: [] });
    expect(res.criteria).toEqual([]);
  });
});
