import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  collectUnsafeTrivialFiles,
  evaluateGate,
  extractRequirementIds,
  GATE_DISCLAIMER,
  parseSkipSpecsFromFrontmatter,
  parseTierFromFrontmatter,
  tokenizeVerifyCommand,
} from "../../src/cli/commands/check-gate.js";
import { parseChangeTier, runNewChange } from "../../src/cli/commands/new-change.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-v110-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  vi.restoreAllMocks();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("v1.1.0 zero-friction tiers, anti-downgrade, and executable evidence", () => {
  it("parses valid tiers and rejects invalid values", () => {
    expect(parseChangeTier(undefined)).toBe("standard");
    expect(parseChangeTier("trivial")).toBe("trivial");
    expect(parseChangeTier("CRITICAL")).toBe("critical");
    expect(() => parseChangeTier("fast-bypass")).toThrow(/Invalid tier/);
    expect(parseTierFromFrontmatter("---\ntier: trivial\r\n---\n# body")).toBe("trivial");
    expect(parseTierFromFrontmatter("# no frontmatter\ntier: trivial\n")).toBeNull();
  });

  it("scaffolds only delta-spec.md and handoff.md for tier trivial and passes gate on docs-only diff", () => {
    const dir = makeTempDir();
    expect(runNewChange({ slug: "fix-typo", tier: "trivial", targetDir: dir })).toBe(0);
    const changeDir = path.join(dir, "changes", "fix-typo");
    expect(existsSync(path.join(changeDir, "delta-spec.md"))).toBe(true);
    expect(existsSync(path.join(changeDir, "handoff.md"))).toBe(true);
    expect(existsSync(path.join(changeDir, "plan.md"))).toBe(false);
    expect(existsSync(path.join(changeDir, "tasks.md"))).toBe(false);

    // Replace template placeholders in trivial handoff
    writeFileSync(
      path.join(changeDir, "handoff.md"),
      "# Trivial Change Handoff\n**Change / Feature**: `fix-typo`\n**Tier**: `trivial`\n**Summary**: Fixed README typo\n**Verification**: Visually reviewed diff\n",
    );

    const res = evaluateGate(changeDir, {
      audit: false,
      projectRoot: dir,
      changedFiles: ["README.md", "docs/security-notes.md"],
    });
    expect(res.ok).toBe(true);
    expect(res.tier).toBe("trivial");
    expect(res.disclaimer).toBe(GATE_DISCLAIMER);
    expect(res.checks.find((c) => c.name === "tier-safety")?.passed).toBe(true);
  });

  it("blocks tier trivial anti-downgrade on code, CI, deps, .env, and rename sources", () => {
    const unsafe = collectUnsafeTrivialFiles([
      "README.md",
      "AGENTS.md",
      "CLAUDE.md",
      ".spec-factory/constitution.md",
      ".claude/skills/sf-security-release/SKILL.md",
      "src/cli/index.ts",
      ".github/workflows/ci.yml",
      "package.json",
      ".env.local",
      "src/old.ts -> docs/new.md",
    ]);
    expect(unsafe).toContain("AGENTS.md");
    expect(unsafe).toContain("CLAUDE.md");
    expect(unsafe).toContain(".spec-factory/constitution.md");
    expect(unsafe).toContain(".claude/skills/sf-security-release/SKILL.md");
    expect(unsafe).toContain("src/cli/index.ts");
    expect(unsafe).toContain(".github/workflows/ci.yml");
    expect(unsafe).toContain("package.json");
    expect(unsafe).toContain(".env.local");
    expect(unsafe).toContain("src/old.ts");
    expect(unsafe).not.toContain("README.md");

    const dir = makeTempDir();
    expect(runNewChange({ slug: "sneaky", tier: "trivial", targetDir: dir })).toBe(0);
    const changeDir = path.join(dir, "changes", "sneaky");
    writeFileSync(path.join(changeDir, "handoff.md"), "# Done\n");

    const res = evaluateGate(changeDir, {
      audit: false,
      projectRoot: dir,
      changedFiles: ["src/core/platform.ts"],
    });
    expect(res.ok).toBe(false);
    expect(res.checks.find((c) => c.name === "tier-safety")?.passed).toBe(false);
  });

  it("enforces FR-xxx traceability and qa-evidence on tier critical and --strict-trace", () => {
    const dir = makeTempDir();
    const changeDir = path.join(dir, "changes", "auth-flow");
    mkdirSync(changeDir, { recursive: true });
    writeFileSync(
      path.join(changeDir, "delta-spec.md"),
      "---\ntier: critical\n---\n\n## ADDED Requirements\n- FR-001: Login rate limit\n- FR-002: Lockout\n",
    );
    writeFileSync(path.join(changeDir, "plan.md"), "# Plan\n");
    writeFileSync(path.join(changeDir, "tasks.md"), "- [x] done\n");
    writeFileSync(path.join(changeDir, "handoff.md"), "**Builder Session**: `b-1`\n");
    writeFileSync(
      path.join(changeDir, "qa-report.md"),
      "**Reviewer Session**: `r-2`\n**Verdict**: `PASS`\n- Checked FR-001\n",
    );
    writeFileSync(path.join(changeDir, "security-checklist.md"), "**Verdict**: `APPROVED`\n");

    const failing = evaluateGate(changeDir, { audit: false, projectRoot: dir });
    expect(failing.ok).toBe(false);
    expect(failing.tier).toBe("critical");
    expect(failing.checks.find((c) => c.name === "traceability")?.passed).toBe(false);
    expect(failing.checks.find((c) => c.name === "qa-evidence")?.passed).toBe(false);

    writeFileSync(
      path.join(changeDir, "qa-report.md"),
      "**Reviewer Session**: `r-2`\n**Verdict**: `PASS`\n\n## Verification Evidence\n- FR-001 verified (`npm test` exit code 0)\n- FR-002 verified\n",
    );
    const passing = evaluateGate(changeDir, { audit: false, projectRoot: dir });
    expect(passing.ok).toBe(true);
    expect(passing.checks.find((c) => c.name === "traceability")?.passed).toBe(true);
    expect(passing.checks.find((c) => c.name === "qa-evidence")?.passed).toBe(true);

    expect(extractRequirementIds("FR-002 and FR-001 and FR-002")).toEqual(["FR-001", "FR-002"]);
  });

  it("tokenizes safe --verify-cmd and rejects shell metacharacters", () => {
    expect(tokenizeVerifyCommand("npm test")).toEqual({ bin: "npm", args: ["test"] });
    for (const bad of ["", "npm test && whoami", "echo a|b", "echo $(id)", "cmd;ls", "echo `x`", 'a "b"', "echo %PATH%", "echo !VAR!", "echo a^b"]) {
      expect(tokenizeVerifyCommand(bad)).toBeNull();
    }

    const dir = makeTempDir();
    expect(runNewChange({ slug: "verify-demo", tier: "trivial", targetDir: dir })).toBe(0);
    const changeDir = path.join(dir, "changes", "verify-demo");
    writeFileSync(path.join(changeDir, "handoff.md"), "# Done\n");

    const unsafeRes = evaluateGate(changeDir, {
      audit: false,
      projectRoot: dir,
      changedFiles: ["README.md"],
      verifyCmd: "node -e 1 && echo bad",
    });
    expect(unsafeRes.ok).toBe(false);
    expect(unsafeRes.checks.find((c) => c.name === "verify-cmd")?.passed).toBe(false);

    const safeRes = evaluateGate(changeDir, {
      audit: false,
      projectRoot: dir,
      changedFiles: ["README.md"],
      verifyCmd: "node --version",
    });
    expect(safeRes.ok).toBe(true);
    expect(safeRes.checks.find((c) => c.name === "verify-cmd")?.passed).toBe(true);
  });

  it("keeps standard tier scaffolding backwards-compatible with 4 files and injects critical tier header", () => {
    const dir = makeTempDir();
    expect(runNewChange({ slug: "std-change", targetDir: dir })).toBe(0);
    expect(existsSync(path.join(dir, "changes", "std-change", "plan.md"))).toBe(true);
    expect(readFileSync(path.join(dir, "changes", "std-change", "delta-spec.md"), "utf8")).toContain(
      "tier: standard",
    );

    expect(runNewChange({ slug: "crit-change", tier: "critical", targetDir: dir })).toBe(0);
    expect(readFileSync(path.join(dir, "changes", "crit-change", "delta-spec.md"), "utf8")).toContain(
      "tier: critical",
    );
  });

  it("reports skipSpecs: true in JSON for tier trivial", () => {
    const dir = makeTempDir();
    const out: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      out.push(String(chunk));
      return true;
    });
    expect(runNewChange({ slug: "json-triv", tier: "trivial", json: true, targetDir: dir })).toBe(0);
    const parsed = JSON.parse(out.join("")) as { tier: string; skipSpecs: boolean };
    expect(parsed.tier).toBe("trivial");
    expect(parsed.skipSpecs).toBe(true);
  });

  it("scopes skip_specs: true to frontmatter and still enforces traceability on critical FR-xxx", () => {
    expect(parseSkipSpecsFromFrontmatter("---\nskip_specs: true\n---\n")).toBe(true);
    expect(parseSkipSpecsFromFrontmatter("# Body\nskip_specs: true\n")).toBe(false);

    const dir = makeTempDir();
    const changeDir = path.join(dir, "changes", "crit-bypass");
    mkdirSync(changeDir, { recursive: true });
    writeFileSync(
      path.join(changeDir, "delta-spec.md"),
      "---\ntier: critical\nskip_specs: true\n---\n\n## ADDED Requirements\n- FR-001: Auth check\n",
    );
    writeFileSync(path.join(changeDir, "plan.md"), "# Plan\n");
    writeFileSync(path.join(changeDir, "tasks.md"), "- [x] done\n");
    writeFileSync(path.join(changeDir, "handoff.md"), "**Builder Session**: `b-1`\n");
    writeFileSync(
      path.join(changeDir, "qa-report.md"),
      "**Reviewer Session**: `r-2`\n**Verdict**: `PASS`\n## Verification Evidence\n- Checked FR-0010\n",
    );
    writeFileSync(path.join(changeDir, "security-checklist.md"), "**Verdict**: `APPROVED`\n");

    const res = evaluateGate(changeDir, { audit: false, projectRoot: dir });
    expect(res.ok).toBe(false);
    expect(res.checks.find((c) => c.name === "traceability")?.passed).toBe(false);
  });

  it("passes tier trivial in a real git repo for untracked docs and blocks committed code changes", () => {
    const dir = makeTempDir();
    const git = (args: string[]) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    expect(git(["init"]).status).toBe(0);
    git(["config", "user.email", "test@example.com"]);
    git(["config", "user.name", "Test"]);
    writeFileSync(path.join(dir, "README.md"), "# Hello\n");
    git(["add", "README.md"]);
    expect(git(["commit", "-m", "init"]).status).toBe(0);

    // Happy path: untracked changes/<slug>/ + edited README.md
    expect(runNewChange({ slug: "doc-fix", tier: "trivial", targetDir: dir })).toBe(0);
    const changeDir = path.join(dir, "changes", "doc-fix");
    writeFileSync(path.join(changeDir, "handoff.md"), "# Done\n");
    writeFileSync(path.join(dir, "README.md"), "# Hello World\n");
    const okRes = evaluateGate(changeDir, { audit: false, projectRoot: dir });
    expect(okRes.ok).toBe(true);
    expect(okRes.checks.find((c) => c.name === "tier-safety")?.passed).toBe(true);

    // Committed code change in HEAD must fail tier: trivial even when working tree is clean
    mkdirSync(path.join(dir, "src"), { recursive: true });
    writeFileSync(path.join(dir, "src", "app.ts"), "export const x = 1;\n");
    git(["add", "."]);
    expect(git(["commit", "-m", "sneaky code"]).status).toBe(0);
    const failRes = evaluateGate(changeDir, { audit: false, projectRoot: dir });
    expect(failRes.ok).toBe(false);
    expect(failRes.checks.find((c) => c.name === "tier-safety")?.passed).toBe(false);

    // Committed rename git mv src/app.ts docs/moved.md must also fail tier: trivial (--no-renames)
    mkdirSync(path.join(dir, "docs"), { recursive: true });
    expect(git(["mv", "src/app.ts", "docs/moved.md"]).status).toBe(0);
    expect(git(["commit", "-m", "sneaky rename"]).status).toBe(0);
    const renameFailRes = evaluateGate(changeDir, { audit: false, projectRoot: dir });
    expect(renameFailRes.ok).toBe(false);
    expect(renameFailRes.checks.find((c) => c.name === "tier-safety")?.passed).toBe(false);
  });
});
