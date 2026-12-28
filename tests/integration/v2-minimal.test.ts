import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  evaluateV2Verify,
  isLogicSourceFile,
  isTestFile,
  runV2Init,
  runV2New,
} from "../../src/cli/commands/v2.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-v2-"));
  tempDirs.push(dir);
  return dir;
}

function initGitRepo(dir: string): void {
  spawnSync("git", ["init", "-b", "main"], { cwd: dir, encoding: "utf8" });
  spawnSync("git", ["config", "user.email", "test@example.com"], { cwd: dir, encoding: "utf8" });
  spawnSync("git", ["config", "user.name", "Test User"], { cwd: dir, encoding: "utf8" });
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("v2 minimal adoption pilot (zero noise, 1-file spec, executable verify)", () => {
  it("initializes 1 guide file + .specs/ with --local keeping git status completely clean", () => {
    const dir = makeTempDir();
    initGitRepo(dir);
    expect(runV2Init({ tool: "agents", local: true, targetDir: dir })).toBe(0);
    // Idempotent second run should not duplicate exclude lines
    expect(runV2Init({ tool: "agents", local: true, targetDir: dir })).toBe(0);

    expect(existsSync(path.join(dir, "AGENTS.md"))).toBe(true);
    expect(existsSync(path.join(dir, ".specs"))).toBe(true);
    expect(existsSync(path.join(dir, ".claude"))).toBe(false);
    expect(existsSync(path.join(dir, ".spec-factory"))).toBe(false);

    const excludeContent = readFileSync(path.join(dir, ".git", "info", "exclude"), "utf8");
    expect(excludeContent.match(/^AGENTS\.md$/gm)?.length).toBe(1);
    expect(excludeContent.match(/^\.specs\/$/gm)?.length).toBe(1);

    const status = spawnSync("git", ["status", "--porcelain=v1"], { cwd: dir, encoding: "utf8" });
    expect((status.stdout || "").trim()).toBe("");
  });

  it("injects a concise .NET note in v2 init only when a .NET project is detected", () => {
    const netDir = makeTempDir();
    writeFileSync(path.join(netDir, "App.csproj"), "<Project></Project>\n");
    expect(runV2Init({ tool: "claude", targetDir: netDir })).toBe(0);
    expect(readFileSync(path.join(netDir, "CLAUDE.md"), "utf8")).toContain("csharp-ls");

    const jsDir = makeTempDir();
    expect(runV2Init({ tool: "agents", targetDir: jsDir })).toBe(0);
    expect(readFileSync(path.join(jsDir, "AGENTS.md"), "utf8")).not.toContain("csharp-ls");
  });

  it("creates a single .specs/<slug>.md file and rejects traversal slugs", () => {
    const dir = makeTempDir();
    expect(() => runV2New({ slug: "../escape", targetDir: dir })).toThrow(/Invalid slug/);
    expect(runV2New({ slug: "add-cache", targetDir: dir })).toBe(0);
    const specContent = readFileSync(path.join(dir, ".specs", "add-cache.md"), "utf8");
    expect(specContent).toContain("## Problem");
    expect(specContent).toContain("## Verifiable Criteria (Edge Cases)");
    expect(runV2New({ slug: "add-cache", targetDir: dir })).toBe(2);
    expect(runV2New({ slug: "docs-fix", trivial: true, targetDir: dir })).toBe(0);
    expect(readFileSync(path.join(dir, ".specs", "docs-fix.md"), "utf8")).toContain("tier: trivial");
  });

  it("classifies logic vs test files accurately across JS/TS, .NET, Python, and Go", () => {
    expect(isLogicSourceFile("src/calc.ts")).toBe(true);
    expect(isLogicSourceFile("src/Services/Order.cs")).toBe(true);
    expect(isLogicSourceFile("tests/calc.test.ts")).toBe(false);
    expect(isLogicSourceFile("OrderTests.cs")).toBe(false);
    expect(isLogicSourceFile("pkg/math_test.go")).toBe(false);
    expect(isTestFile("tests/calc.test.ts")).toBe(true);
    expect(isTestFile("OrderTests.cs")).toBe(true);
    expect(isLogicSourceFile("README.md")).toBe(false);
  });

  it("requires tests or passing --cmd when logic files change and generates --pr-summary", () => {
    const dir = makeTempDir();
    expect(runV2New({ slug: "billing-fix", targetDir: dir })).toBe(0);
    writeFileSync(
      path.join(dir, ".specs", "billing-fix.md"),
      "---\nid: billing-fix\ntier: standard\n---\n# billing-fix\n## Verifiable Criteria (Edge Cases)\n- Rejects negative totals\n",
    );

    // Logic only -> FAIL
    const failRes = evaluateV2Verify({
      slug: "billing-fix",
      targetDir: dir,
      audit: false,
      changedFiles: ["src/billing.ts"],
    });
    expect(failRes.ok).toBe(false);
    expect(failRes.checks.find((c) => c.name === "logic-evidence")?.passed).toBe(false);

    // Logic + test -> PASS + PR summary includes criteria
    const passRes = evaluateV2Verify({
      slug: "billing-fix",
      targetDir: dir,
      audit: false,
      prSummary: true,
      changedFiles: ["src/billing.ts", "tests/billing.test.ts"],
    });
    expect(passRes.ok).toBe(true);
    expect(passRes.prSummary).toContain("## spec-factory verify: PASSED");
    expect(passRes.prSummary).toContain("Rejects negative totals");

    // Passing --cmd satisfies logic evidence without test diff
    const cmdRes = evaluateV2Verify({
      targetDir: dir,
      audit: false,
      changedFiles: ["src/billing.ts"],
      cmd: "node --version",
    });
    expect(cmdRes.ok).toBe(true);
    expect(cmdRes.checks.find((c) => c.name === "verify-cmd")?.passed).toBe(true);

    // Unsafe metacharacter in --cmd rejected
    expect(() =>
      evaluateV2Verify({
        targetDir: dir,
        audit: false,
        changedFiles: ["src/billing.ts"],
        cmd: "node -e 1; echo pwned",
      }),
    ).toThrow();
  });

  it("blocks trivial tier when non-doc files or git renames are present", () => {
    const dir = makeTempDir();
    initGitRepo(dir);
    expect(runV2New({ slug: "typo", trivial: true, targetDir: dir })).toBe(0);
    const badRes = evaluateV2Verify({
      slug: "typo",
      targetDir: dir,
      audit: false,
      changedFiles: ["src/auth.ts -> docs/auth.md"],
    });
    expect(badRes.ok).toBe(false);
    expect(badRes.checks.find((c) => c.name === "tier-safety")?.passed).toBe(false);

    const goodRes = evaluateV2Verify({
      slug: "typo",
      targetDir: dir,
      audit: false,
      changedFiles: ["README.md"],
    });
    expect(goodRes.ok).toBe(true);
  });

  it("ships a valid composite reusable GitHub Action without unsafe runner paths", () => {
    const actionPath = path.join(process.cwd(), ".github", "actions", "verify", "action.yml");
    const content = readFileSync(actionPath, "utf8");
    expect(content).toContain("using: composite");
    expect(content).toContain("v2 verify");
    expect(content).toContain("RUNNER_TEMP");
    expect(content).toContain("GITHUB_STEP_SUMMARY");
    expect(content).not.toContain("/tmp/sf-summary.md");
  });
});
