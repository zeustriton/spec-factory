import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
  writeFileSync(path.join(dir, "delta-spec.md"), "# Delta Spec\n", "utf8");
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
  it("passes when all required artifacts and independent verdicts are present", () => {
    // Arrange
    const dir = makeTempDir();
    writeCompleteChange(dir);

    // Act
    const result = evaluateGate(dir);

    // Assert
    expect(result.ok).toBe(true);
    expect(result.failures).toEqual([]);
    expect(runCheckGate({ targetDir: dir })).toBe(0);
  });

  it("fails closed when target directory does not exist", () => {
    const result = evaluateGate(path.join(os.tmpdir(), "does-not-exist-sf-gate"));
    expect(result.ok).toBe(false);
    expect(result.failures[0]).toContain("Directory not found");
  });

  it("fails closed when required artifacts are missing", () => {
    const dir = makeTempDir();
    writeFileSync(path.join(dir, "spec.md"), "# Spec\n", "utf8");

    const result = evaluateGate(dir);
    expect(result.ok).toBe(false);
    expect(result.failures.join("\n")).toContain("plan.md");
    expect(result.failures.join("\n")).toContain("qa-report.md");
    expect(result.failures.join("\n")).toContain("security-checklist.md");
  });

  it("fails when qa-report.md verdict is FAIL or reviewer matches builder", () => {
    const dir = makeTempDir();
    writeCompleteChange(dir);
    writeFileSync(
      path.join(dir, "qa-report.md"),
      "# QA\n**Reviewer Session**: `builder`\n**Verdict**: `FAIL`\n",
      "utf8",
    );

    const result = evaluateGate(dir);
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

    const result = evaluateGate(dir);
    expect(result.ok).toBe(false);
    expect(result.failures.join("\n")).toContain("security-blockers");
    expect(runCheckGate({ targetDir: dir })).toBe(1);
  });
});
