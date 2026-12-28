import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runArchive } from "../../src/cli/commands/archive.js";
import { evaluateGate } from "../../src/cli/commands/check-gate.js";
import { collectDoctorChecks } from "../../src/cli/commands/doctor.js";
import { runEngineAction } from "../../src/cli/commands/engine.js";
import { runNewChange } from "../../src/cli/commands/new-change.js";
import { runUx } from "../../src/cli/commands/ux.js";
import { UPSTREAM_ENGINES } from "../../src/core/engines.js";
import { detectWorkspaceEngines, resolveSafeWorkspaceFile } from "../../src/engines/bridges.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-v080-"));
  tempDirs.push(dir);
  return dir;
}

function writePassingChange(dir: string, slug: string, opts: { skipSpecs?: boolean } = {}): string {
  const changeDir = path.join(dir, "changes", slug);
  mkdirSync(changeDir, { recursive: true });
  writeFileSync(
    path.join(changeDir, "delta-spec.md"),
    opts.skipSpecs
      ? `---\nchange_id: "${slug}"\nskip_specs: true\n---\n\n# Refactor\n`
      : `---\nchange_id: "${slug}"\nskip_specs: false\n---\n\n## ADDED Requirements\n- sample requirement\n`,
  );
  writeFileSync(path.join(changeDir, "plan.md"), "# Plan\n");
  writeFileSync(path.join(changeDir, "tasks.md"), "- [x] done\n");
  writeFileSync(path.join(changeDir, "handoff.md"), "**Builder Session**: `builder-1`\n");
  writeFileSync(
    path.join(changeDir, "qa-report.md"),
    "**Reviewer Session**: `reviewer-2`\n**Verdict**: `PASS`\n",
  );
  writeFileSync(path.join(changeDir, "security-checklist.md"), "**Verdict**: `APPROVED`\n");
  return changeDir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("v0.8.0 UX workflow, real engine bridges, and honest capabilities", () => {
  it("scaffolds ux-spec.md only when --with-ux is passed", () => {
    const dir = makeTempDir();
    expect(runNewChange({ slug: "api-only", targetDir: dir })).toBe(0);
    expect(existsSync(path.join(dir, "changes", "api-only", "ux-spec.md"))).toBe(false);

    expect(runNewChange({ slug: "ui-flow", withUx: true, targetDir: dir })).toBe(0);
    const uxPath = path.join(dir, "changes", "ui-flow", "ux-spec.md");
    expect(existsSync(uxPath)).toBe(true);
    const ux = readFileSync(uxPath, "utf8");
    expect(ux).toContain('change_id: "ui-flow"');
    expect(ux).toContain("WCAG 2.2 AA");
  });

  it("enforces ux-states and ux-a11y only when ux-spec.md exists", () => {
    const dir = makeTempDir();
    const backendDir = writePassingChange(dir, "backend");
    const backendGate = evaluateGate(backendDir, { audit: false, projectRoot: dir });
    expect(backendGate.ok).toBe(true);
    expect(backendGate.checks.some((c) => c.name === "ux-states")).toBe(false);

    const uiDir = writePassingChange(dir, "ui");
    writeFileSync(
      path.join(uiDir, "ux-spec.md"),
      "# UX\n- Loading\n- Empty\n- [ ] Contrast check\n",
    );
    const failingUx = evaluateGate(uiDir, { audit: false, projectRoot: dir });
    expect(failingUx.ok).toBe(false);
    expect(failingUx.checks.find((c) => c.name === "ux-states")?.passed).toBe(false);
    expect(failingUx.checks.find((c) => c.name === "ux-a11y")?.passed).toBe(false);

    writeFileSync(
      path.join(uiDir, "ux-spec.md"),
      "# UX\n- Loading\n- Empty\n- Error\n- Success\n- [x] Contrast check\n",
    );
    const passingUx = evaluateGate(uiDir, { audit: false, projectRoot: dir });
    expect(passingUx.ok).toBe(true);
    expect(passingUx.checks.find((c) => c.name === "ux-states")?.passed).toBe(true);
    expect(passingUx.checks.find((c) => c.name === "ux-a11y")?.passed).toBe(true);
  });

  it("detects openspec, specify/speckit-*, and bmad UX artifacts safely", () => {
    const dir = makeTempDir();
    mkdirSync(path.join(dir, "openspec", "changes"), { recursive: true });
    mkdirSync(path.join(dir, ".specify"), { recursive: true });
    mkdirSync(path.join(dir, ".claude", "skills", "speckit-specify"), { recursive: true });
    mkdirSync(path.join(dir, "_bmad-output", "planning"), { recursive: true });
    writeFileSync(
      path.join(dir, "_bmad-output", "planning", "ux-design-specification.md"),
      "# Sally UX Spec\n",
    );

    const ws = detectWorkspaceEngines(dir);
    expect(ws.openspec.detected).toBe(true);
    expect(ws.openspec.hasChangesDir).toBe(true);
    expect(ws.specify.detected).toBe(true);
    expect(ws.specify.speckitSkillsCount).toBe(1);
    expect(ws.bmad.detected).toBe(true);
    expect(ws.bmad.uxArtifacts).toEqual(["_bmad-output/planning/ux-design-specification.md"]);
  });

  it("blocks out-of-workspace path traversal in resolveSafeWorkspaceFile and ux --import", () => {
    const dir = makeTempDir();
    const outside = makeTempDir();
    const secretFile = path.join(outside, "outside.md");
    writeFileSync(secretFile, "secret");
    writePassingChange(dir, "safe-ux");

    expect(resolveSafeWorkspaceFile(dir, secretFile)).toBeNull();
    expect(resolveSafeWorkspaceFile(dir, "../outside.md")).toBeNull();
    expect(runUx({ slug: "safe-ux", importPath: secretFile, targetDir: dir })).toBe(1);
  });

  it("imports a detected _bmad-output UX artifact via ux --from-bmad", () => {
    const dir = makeTempDir();
    writePassingChange(dir, "bmad-ux");
    mkdirSync(path.join(dir, "_bmad-output"), { recursive: true });
    writeFileSync(path.join(dir, "_bmad-output", "ux-flow.md"), "# BMAD UX Output\n");

    const code = runUx({
      slug: "bmad-ux",
      fromBmad: true,
      targetDir: dir,
      probeFn: () => ({ available: false, detail: "missing" }),
    });
    expect(code).toBe(0);
    const content = readFileSync(path.join(dir, "changes", "bmad-ux", "ux-spec.md"), "utf8");
    expect(content).toContain("engine: bmad-method");
    expect(content).toContain("# BMAD UX Output");
  });

  it("refuses to archive a change that fails check-gate", () => {
    const dir = makeTempDir();
    expect(runNewChange({ slug: "unverified", targetDir: dir })).toBe(0);
    expect(runArchive({ slug: "unverified", audit: false, targetDir: dir })).toBe(1);
    expect(existsSync(path.join(dir, "changes", "unverified"))).toBe(true);
  });

  it("archives a passing standalone change, merges delta spec, and respects skip_specs: true", () => {
    const dir = makeTempDir();
    writePassingChange(dir, "feat-merge");
    expect(
      runArchive({ slug: "feat-merge", audit: false, targetDir: dir, date: "2026-12-28" }),
    ).toBe(0);
    expect(existsSync(path.join(dir, "changes", "feat-merge"))).toBe(false);
    expect(existsSync(path.join(dir, "changes", "archive", "2026-12-28-feat-merge"))).toBe(true);
    expect(readFileSync(path.join(dir, "specs", "feat-merge.md"), "utf8")).toContain(
      "sample requirement",
    );

    writePassingChange(dir, "pure-refactor", { skipSpecs: true });
    expect(
      runArchive({ slug: "pure-refactor", audit: false, targetDir: dir, date: "2026-12-28" }),
    ).toBe(0);
    expect(existsSync(path.join(dir, "specs", "pure-refactor.md"))).toBe(false);
    expect(existsSync(path.join(dir, "changes", "archive", "2026-12-28-pure-refactor"))).toBe(true);
  });

  it("enforces allowlisted actions in engine run and refuses unverified bmad-method actions", () => {
    expect(runEngineAction({ engine: "openspec", action: "not-allowed", args: [] })).toBe(1);
    expect(runEngineAction({ engine: "specify", action: "rm-rf", args: [] })).toBe(1);
    expect(runEngineAction({ engine: "bmad-method", action: "ux", args: [] })).toBe(1);
    expect(runEngineAction({ engine: "unknown", action: "status", args: [] })).toBe(1);
  });

  it("reports honest integrationMode and workspace artifacts in doctor", () => {
    expect(UPSTREAM_ENGINES.find((e) => e.id === "openspec")?.integrationMode).toBe("bridged");
    expect(UPSTREAM_ENGINES.find((e) => e.id === "specify")?.integrationMode).toBe("bridged");
    expect(UPSTREAM_ENGINES.find((e) => e.id === "bmad-method")?.integrationMode).toBe("passthrough");

    const dir = makeTempDir();
    mkdirSync(path.join(dir, ".specify"), { recursive: true });
    const { checks, workspace } = collectDoctorChecks(dir);
    expect(workspace.specify.detected).toBe(true);
    expect(checks.find((c) => c.name === "specify-ws")?.available).toBe(true);
    expect(checks.find((c) => c.name === "openspec")?.integrationMode).toBe("bridged");
  }, 15_000);

  it("blocks non-markdown imports in ux --import (e.g. .env)", () => {
    const dir = makeTempDir();
    writePassingChange(dir, "env-guard");
    writeFileSync(path.join(dir, ".env"), "SECRET=should-not-import\n");
    expect(runUx({ slug: "env-guard", importPath: ".env", targetDir: dir })).toBe(1);
    expect(existsSync(path.join(dir, "changes", "env-guard", "ux-spec.md"))).toBe(false);
  });

  it("rejects invalid/traversal archive date and replaces existing archive atomically with --force", () => {
    const dir = makeTempDir();
    writePassingChange(dir, "date-guard");
    expect(runArchive({ slug: "date-guard", audit: false, targetDir: dir, date: "../escape" })).toBe(1);
    expect(runArchive({ slug: "date-guard", audit: false, targetDir: dir, date: "2026-12-28" })).toBe(0);

    // Existing archive destination: conflict without --force, atomic replace with --force
    writePassingChange(dir, "date-guard");
    expect(runArchive({ slug: "date-guard", audit: false, targetDir: dir, date: "2026-12-28" })).toBe(2);
    expect(
      runArchive({ slug: "date-guard", audit: false, targetDir: dir, date: "2026-12-28", force: true }),
    ).toBe(0);
    expect(existsSync(path.join(dir, "changes", "date-guard"))).toBe(false);
    expect(existsSync(path.join(dir, "changes", "archive", "2026-12-28-date-guard"))).toBe(true);
    expect(existsSync(path.join(dir, "specs", "date-guard.md"))).toBe(true);
  });
});
