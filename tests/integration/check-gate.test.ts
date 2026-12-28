import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { evaluateGate, runCheckGate } from "../../src/cli/commands/check-gate.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-gate-"));
  tempDirs.push(dir);
  return dir;
}

function writeCompleteChange(dir: string): void {
  writeFileSync(
    path.join(dir, "delta-spec.md"),
    "# Delta Spec\n\n## ADDED Requirements\n- Adds feature\n",
    "utf8",
  );
  writeFileSync(path.join(dir, "plan.md"), "# Plan\n", "utf8");
  writeFileSync(path.join(dir, "tasks.md"), "# Tasks\n", "utf8");
  writeFileSync(
    path.join(dir, "handoff.md"),
    "# Handoff\n**From Role**: `builder`\n",
    "utf8",
  );
  writeFileSync(
    path.join(dir, "qa-report.md"),
    "# QA Report\n**Reviewer Session**: `fresh-qa-session-123`\n**Verdict**: `PASS`\n",
    "utf8",
  );
  writeFileSync(
    path.join(dir, "security-checklist.md"),
    "# Security\n**Verdict**: `APPROVED`\n- [x] A01 Verified\n",
    "utf8",
  );
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("evaluateGate / check-gate", () => {
  it("passes when all required artifacts, contracts, and independent verdicts are valid", () => {
    const dir = makeTempDir();
    writeCompleteChange(dir);

    const result = evaluateGate(dir, { audit: false, projectRoot: dir });
    expect(result.ok).toBe(true);
    expect(result.failures).toEqual([]);
    expect(runCheckGate({ targetDir: dir, audit: false, projectRoot: dir })).toBe(0);
  });

  it("fails closed when target directory does not exist", () => {
    const result = evaluateGate(path.join(os.tmpdir(), "does-not-exist-sf-gate"), { audit: false });
    expect(result.ok).toBe(false);
    expect(result.failures[0]).toContain("Directory not found");
  });

  it("fails closed when required artifacts are missing", () => {
    const dir = makeTempDir();
    writeFileSync(path.join(dir, "spec.md"), "# Spec\nFR-001 test\n## Non-Goals\n- None\n", "utf8");

    const result = evaluateGate(dir, { audit: false, projectRoot: dir });
    expect(result.ok).toBe(false);
    expect(result.failures.join("\n")).toContain("plan.md");
    expect(result.failures.join("\n")).toContain("qa-report.md");
    expect(result.failures.join("\n")).toContain("security-checklist.md");
  });

  it("fails when spec.md omits FR-xxx or Non-Goals", () => {
    const dir = makeTempDir();
    writeCompleteChange(dir);
    rmSync(path.join(dir, "delta-spec.md"));
    writeFileSync(path.join(dir, "spec.md"), "# Spec without contracts\n", "utf8");

    const result = evaluateGate(dir, { audit: false, projectRoot: dir });
    expect(result.ok).toBe(false);
    expect(result.failures.join("\n")).toContain("spec-contract");
  });

  it("fails when unfilled template placeholders exist in change or root constitution", () => {
    const root = makeTempDir();
    const changeDir = path.join(root, "changes", "demo");
    mkdirSync(changeDir, { recursive: true });
    mkdirSync(path.join(root, ".spec-factory"), { recursive: true });
    writeCompleteChange(changeDir);
    writeFileSync(
      path.join(root, ".spec-factory", "constitution.md"),
      "# Constitution\n- Runtime: <fill in>\n",
      "utf8",
    );

    const result = evaluateGate(changeDir, { audit: false, projectRoot: root });
    expect(result.ok).toBe(false);
    expect(result.failures.join("\n")).toContain("no-placeholders");
    expect(result.failures.join("\n")).toContain("<fill in>");
  });

  it("fails when qa-report.md verdict is FAIL, reviewer matches builder, or starts with <", () => {
    const dir = makeTempDir();
    writeCompleteChange(dir);
    writeFileSync(
      path.join(dir, "qa-report.md"),
      "# QA\n**Reviewer Session**: `<session-id>`\n**Verdict**: `FAIL`\n",
      "utf8",
    );

    const result = evaluateGate(dir, { audit: false, projectRoot: dir });
    expect(result.ok).toBe(false);
    expect(result.failures.join("\n")).toContain("qa-verdict");
    expect(result.failures.join("\n")).toContain("qa-independence");
  });

  it("fails when security-checklist.md contains a [!] blocking finding", () => {
    const dir = makeTempDir();
    writeCompleteChange(dir);
    writeFileSync(
      path.join(dir, "security-checklist.md"),
      "# Security\n**Verdict**: `APPROVED`\n- [!] A05 Injection detected\n",
      "utf8",
    );

    const result = evaluateGate(dir, { audit: false, projectRoot: dir });
    expect(result.ok).toBe(false);
    expect(result.failures.join("\n")).toContain("security-blockers");
    expect(runCheckGate({ targetDir: dir, audit: false, projectRoot: dir })).toBe(1);
  });
});
