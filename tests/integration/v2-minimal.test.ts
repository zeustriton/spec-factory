import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runBootstrapInteractive, isAffirmativeAnswer } from "../../src/cli/commands/bootstrap.js";
import { runDotnetVulnCheck } from "../../src/cli/commands/check-gate.js";
import {
  detectDefaultVerifyCommand,
  evaluateOsvWithBaseline,
  evaluateV2Verify,
  getChangedFilesForVerify,
  isLogicSourceFile,
  isTestFile,
  parseAuditBaseline,
  parseV2Scope,
  readSavedVerifyCommand,
  runV2Init,
  runV2List,
  runV2New,
  tokenizeSafeCommand,
} from "../../src/cli/commands/v2.js";
import { inspectDotnetProjects } from "../../src/core/dotnet.js";
import { getInstallArgsForPlatform, SECURITY_SCANNERS } from "../../src/core/engines.js";
import * as platform from "../../src/core/platform.js";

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
  vi.restoreAllMocks();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("v2 minimal adoption pilot (hardened after OpenCode/DeepSeek dogfooding)", () => {
  it("initializes 1 untracked guide file + .specs/ with --local keeping git status clean", () => {
    const dir = makeTempDir();
    initGitRepo(dir);
    expect(runV2Init({ tool: "agents", local: true, targetDir: dir })).toBe(0);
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

  it("refuses --local on tracked AGENTS.md and refuses overwriting an existing v1 block without --force", () => {
    const dir = makeTempDir();
    initGitRepo(dir);
    writeFileSync(
      path.join(dir, "AGENTS.md"),
      "<!-- spec-factory:start -->\n## Spec Factory v1\n- Old rule\n<!-- spec-factory:end -->\n",
    );
    spawnSync("git", ["add", "AGENTS.md"], { cwd: dir, encoding: "utf8" });
    spawnSync("git", ["commit", "-m", "track AGENTS.md"], { cwd: dir, encoding: "utf8" });

    // Refused without --force (exit 2) and suggests an untracked alternative tool
    const errOut: string[] = [];
    vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
      errOut.push(String(chunk));
      return true;
    });
    expect(runV2Init({ tool: "agents", local: true, targetDir: dir })).toBe(2);
    expect(errOut.join("")).toContain("spec-factory v2 init --local --tool cursor");
    expect(readFileSync(path.join(dir, "AGENTS.md"), "utf8")).toContain("Spec Factory v1");

    // Refused even without --local when block differs and !force
    expect(runV2Init({ tool: "agents", targetDir: dir })).toBe(2);

    // Succeeds with --force and warns honestly that file is tracked
    const out: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      out.push(String(chunk));
      return true;
    });
    expect(runV2Init({ tool: "agents", local: true, force: true, targetDir: dir })).toBe(0);
    expect(out.join("")).toContain("is tracked by git");
    expect(out.join("")).not.toContain("0 PR noise");
    expect(readFileSync(path.join(dir, "AGENTS.md"), "utf8")).toContain("Spec Factory (Minimal)");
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

  it("supports safe quoted args in --cmd and rejects shell metacharacters or unclosed quotes", () => {
    expect(tokenizeSafeCommand('dotnet test --filter "FullyQualifiedName~Order Service"')).toEqual({
      bin: "dotnet",
      args: ["test", "--filter", "FullyQualifiedName~Order Service"],
    });
    expect(tokenizeSafeCommand("node -e '1+1'")).toEqual({ bin: "node", args: ["-e", "1+1"] });
    expect(tokenizeSafeCommand('node --filter "unclosed')).toBeNull();
    expect(tokenizeSafeCommand("node -v; echo pwned")).toBeNull();
    expect(tokenizeSafeCommand('node -e "a && b"')).toBeNull();
    expect(tokenizeSafeCommand("echo $(whoami)")).toBeNull();
  });

  it("defaults verify scope to working tree (does not pull older branch commits) and fails explicitly on bad --base", () => {
    const dir = makeTempDir();
    initGitRepo(dir);
    mkdirSync(path.join(dir, "src"), { recursive: true });
    mkdirSync(path.join(dir, "tests"), { recursive: true });
    writeFileSync(path.join(dir, "tests", "old.test.ts"), "export const ok = true;\n");
    spawnSync("git", ["add", "."], { cwd: dir, encoding: "utf8" });
    spawnSync("git", ["commit", "-m", "old commit with test"], { cwd: dir, encoding: "utf8" });

    // New untested logic file in working tree ONLY
    writeFileSync(path.join(dir, "src", "billing.ts"), "export const total = (x: number) => x;\n");

    expect(parseV2Scope(undefined)).toBe("working");
    const working = getChangedFilesForVerify(dir, { scope: "working" });
    expect(working.files).toEqual(["src/billing.ts"]);

    // Verify MUST fail because old commit's test is NOT in working diff
    const verifyRes = evaluateV2Verify({ targetDir: dir, audit: false });
    expect(verifyRes.ok).toBe(false);
    expect(verifyRes.evidenceStatus).toBe("missing");

    // Staged scope sees only staged files
    expect(getChangedFilesForVerify(dir, { scope: "staged" }).files).toEqual([]);
    spawnSync("git", ["add", "src/billing.ts"], { cwd: dir, encoding: "utf8" });
    expect(getChangedFilesForVerify(dir, { scope: "staged" }).files).toEqual(["src/billing.ts"]);

    // Invalid --base MUST fail explicitly (no silent HEAD~1 fallback)
    const badBase = evaluateV2Verify({ targetDir: dir, scope: "branch", base: "does/not-exist", audit: false });
    expect(badBase.ok).toBe(false);
    expect(badBase.checks.find((c) => c.name === "diff-base")?.passed).toBe(false);
  });

  it("fails closed on UNVERIFIED by default, allows opt-out with --allow-unverified, and detects default test commands", () => {
    const dir = makeTempDir();
    expect(runV2New({ slug: "billing-fix", targetDir: dir })).toBe(0);
    writeFileSync(
      path.join(dir, ".specs", "billing-fix.md"),
      "---\nid: billing-fix\ntier: standard\n---\n# billing-fix\n## Verifiable Criteria (Edge Cases)\n- Rejects negative totals\n",
    );

    // Default (strict-by-default): test file touched WITHOUT running command -> FAIL
    const strictDefault = evaluateV2Verify({
      slug: "billing-fix",
      targetDir: dir,
      audit: false,
      changedFiles: ["src/billing.ts", "tests/billing.test.ts"],
    });
    expect(strictDefault.ok).toBe(false);
    expect(strictDefault.evidenceStatus).toBe("unverified");

    // Explicit opt-out (--allow-unverified) -> exit 0 labeled UNVERIFIED
    const optOut = evaluateV2Verify({
      slug: "billing-fix",
      targetDir: dir,
      audit: false,
      allowUnverified: true,
      prSummary: true,
      changedFiles: ["src/billing.ts", "tests/billing.test.ts"],
    });
    expect(optOut.ok).toBe(true);
    expect(optOut.evidenceStatus).toBe("unverified");
    expect(optOut.prSummary).toContain("PASSED (UNVERIFIED)");
    expect(optOut.prSummary).toContain("Rejects negative totals");

    // Auto-detect default test command for package.json (ignoring npm stub) and .NET
    writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ scripts: { test: 'echo "Error: no test specified" && exit 1' } }),
    );
    expect(detectDefaultVerifyCommand(dir)).toBeNull();
    writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ scripts: { test: "vitest run" } }),
    );
    expect(detectDefaultVerifyCommand(dir)?.label).toBe("npm test");

    const netDir = makeTempDir();
    writeFileSync(path.join(netDir, "App.sln"), "");
    expect(detectDefaultVerifyCommand(netDir)).toBeNull();
    mkdirSync(path.join(netDir, "tests"), { recursive: true });
    writeFileSync(
      path.join(netDir, "tests", "App.Tests.csproj"),
      '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><IsTestProject>true</IsTestProject></PropertyGroup></Project>\n',
    );
    expect(detectDefaultVerifyCommand(netDir)?.label).toBe("dotnet test tests/App.Tests.csproj");

    // Passing --cmd -> VERIFIED + cmdExitCode 0
    const verified = evaluateV2Verify({
      targetDir: dir,
      audit: false,
      changedFiles: ["src/billing.ts"],
      cmd: 'node -e "process.exit(0)"',
    });
    expect(verified.ok).toBe(true);
    expect(verified.evidenceStatus).toBe("verified");
    expect(verified.cmdExitCode).toBe(0);
    expect(verified.cmdExecuted).toBe('node -e "process.exit(0)"');
  });

  it("records verify status inside .git/ and lists open specs via v2 list", () => {
    const dir = makeTempDir();
    initGitRepo(dir);
    expect(runV2New({ slug: "alpha", targetDir: dir })).toBe(0);
    expect(runV2New({ slug: "beta", trivial: true, targetDir: dir })).toBe(0);
    mkdirSync(path.join(dir, "src"), { recursive: true });
    writeFileSync(path.join(dir, "src", "a.ts"), "export const a = 1;\n");

    evaluateV2Verify({ slug: "alpha", targetDir: dir, audit: false });
    const out: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      out.push(String(chunk));
      return true;
    });
    expect(runV2List({ targetDir: dir, json: true })).toBe(0);
    const parsed = JSON.parse(out.join("")) as { specs: Array<{ slug: string; tier: string; status: string }> };
    expect(parsed.specs.find((s) => s.slug === "alpha")?.status).toBe("FAILED");
    expect(parsed.specs.find((s) => s.slug === "beta")?.status).toBe("not-run");
  });

  it("classifies logic vs test files and blocks trivial tier on code/renames", () => {
    expect(isLogicSourceFile("src/calc.ts")).toBe(true);
    expect(isLogicSourceFile("src/Services/Order.cs")).toBe(true);
    expect(isLogicSourceFile("tests/calc.test.ts")).toBe(false);
    expect(isTestFile("OrderTests.cs")).toBe(true);

    const dir = makeTempDir();
    expect(runV2New({ slug: "typo", trivial: true, targetDir: dir })).toBe(0);
    expect(
      evaluateV2Verify({
        slug: "typo",
        targetDir: dir,
        audit: false,
        changedFiles: ["src/auth.ts -> docs/auth.md"],
      }).ok,
    ).toBe(false);
    expect(
      evaluateV2Verify({
        slug: "typo",
        targetDir: dir,
        audit: false,
        changedFiles: ["README.md"],
      }).ok,
    ).toBe(true);
  });

  it("ships a strict composite reusable GitHub Action without /tmp paths", () => {
    const content = readFileSync(path.join(process.cwd(), ".github", "actions", "verify", "action.yml"), "utf8");
    expect(content).toContain("--scope branch");
    expect(content).toContain("--strict");
    expect(content).toContain("RUNNER_TEMP");
    expect(content).not.toContain("/tmp/sf-summary.md");
  });

  it("detects legacy .NET Framework solutions, skips dotnet-vuln honestly, and saves --save-cmd inside git-dir", () => {
    const legacyDir = makeTempDir();
    initGitRepo(legacyDir);
    writeFileSync(path.join(legacyDir, "PeruCompras.sln"), "");
    mkdirSync(path.join(legacyDir, "WebApp"), { recursive: true });
    writeFileSync(
      path.join(legacyDir, "WebApp", "WebApp.csproj"),
      '<?xml version="1.0"?><Project ToolsVersion="15.0" xmlns="http://schemas.microsoft.com/developer/msbuild/2003"><Import Project="$(VSToolsPath)\\WebApplications\\Microsoft.WebApplication.targets" /></Project>\n',
    );

    const info = inspectDotnetProjects(legacyDir);
    expect(info.style).toBe("legacy-framework");
    expect(info.legacyProjects).toEqual(["WebApp/WebApp.csproj"]);
    expect(info.sdkProjects).toEqual([]);
    expect(info.testProjects).toEqual([]);
    expect(detectDefaultVerifyCommand(legacyDir)).toBeNull();

    const vulnCheck = runDotnetVulnCheck(legacyDir);
    expect(vulnCheck.passed).toBe(true);
    expect(vulnCheck.detail).toContain("legacy .NET Framework");
    expect(vulnCheck.detail).toContain("WebApp/WebApp.csproj");

    // Save local cmd inside .git/ without dirtying working tree
    const verifyRes = evaluateV2Verify({
      targetDir: legacyDir,
      audit: false,
      changedFiles: ["WebApp/Home.cs"],
      cmd: 'node -e "process.exit(0)"',
      saveCmd: true,
    });
    expect(verifyRes.ok).toBe(true);
    expect(readSavedVerifyCommand(legacyDir)).toBe('node -e "process.exit(0)"');
    expect(existsSync(path.join(legacyDir, ".git", "spec-factory-config.json"))).toBe(true);
  });

  it("prompts interactively with [y/N] in bootstrap and never installs on decline or --no-prompt", async () => {
    expect(isAffirmativeAnswer("y")).toBe(true);
    expect(isAffirmativeAnswer("sí")).toBe(true);
    expect(isAffirmativeAnswer("n")).toBe(false);
    expect(isAffirmativeAnswer("")).toBe(false);

    const osvSpec = SECURITY_SCANNERS.find((s) => s.id === "osv-scanner")!;
    expect(getInstallArgsForPlatform(osvSpec, "win32")).toContain("Google.OSVScanner");

    const spawnSpy = vi.spyOn(platform, "spawnCrossPlatform").mockReturnValue({
      status: 0,
      stdout: "",
      stderr: "",
      pid: 1,
      output: [],
      signal: null,
    });
    const probeMissing = (cmd: string) => ({ available: cmd === "specify", detail: cmd === "specify" ? "ok" : "missing" });

    // Declining all prompts skips without spawning installs
    const confirmNo = vi.fn(async () => false);
    const codeDecline = await runBootstrapInteractive({ probeFn: probeMissing, confirmFn: confirmNo });
    expect(codeDecline).toBe(2);
    expect(confirmNo).toHaveBeenCalledTimes(2);
    expect(spawnSpy).not.toHaveBeenCalled();

    // --no-prompt never calls confirmFn or installs
    const confirmSkip = vi.fn(async () => true);
    const codeNoPrompt = await runBootstrapInteractive({
      probeFn: probeMissing,
      confirmFn: confirmSkip,
      noPrompt: true,
    });
    expect(codeNoPrompt).toBe(2);
    expect(confirmSkip).not.toHaveBeenCalled();
    expect(spawnSpy).not.toHaveBeenCalled();

    // Accepting installs missing engines with shell: false via spawnCrossPlatform
    const confirmYes = vi.fn(async () => true);
    const codeYes = await runBootstrapInteractive({ probeFn: probeMissing, confirmFn: confirmYes });
    expect(codeYes).toBe(0);
    expect(spawnSpy).toHaveBeenCalledTimes(2);
  });

  it("treats missing optional scanners as informational (exit 0) and supports baseline-aware OSV audits", async () => {
    // All engines present, all optional scanners missing -> exit 0 (not exit 2!)
    const engineOnly = (cmd: string) => ({
      available: cmd === "specify" || cmd === "openspec" || cmd === "bmad-method",
      detail: "mock",
    });
    const code = await runBootstrapInteractive({ all: true, noPrompt: true, probeFn: engineOnly });
    expect(code).toBe(0);

    // Baseline parsing & validation
    expect(() => parseAuditBaseline("[]")).toThrow(/Invalid audit baseline/);
    expect(() => parseAuditBaseline('{"ignoreIds":[123]}')).toThrow(/non-empty string/);
    const baseline = parseAuditBaseline(JSON.stringify({ ignoreIds: ["GHSA-5crp-9r3c-p9vr"] }));

    const sampleOsv = JSON.stringify({
      results: [
        {
          packages: [
            {
              package: { name: "Newtonsoft.Json" },
              vulnerabilities: [{ id: "GHSA-5crp-9r3c-p9vr" }],
            },
          ],
        },
      ],
    });
    expect(evaluateOsvWithBaseline(sampleOsv, baseline).passed).toBe(true);
    expect(evaluateOsvWithBaseline(sampleOsv, baseline).detail).toContain("1 known pre-existing in baseline");

    const sampleWithNew = JSON.stringify({
      results: [
        {
          packages: [
            {
              package: { name: "Newtonsoft.Json" },
              vulnerabilities: [{ id: "GHSA-5crp-9r3c-p9vr" }],
            },
            {
              package: { name: "Azure.Identity" },
              vulnerabilities: [{ id: "GHSA-5mfx-4wcx-rv27" }],
            },
          ],
        },
      ],
    });
    const failed = evaluateOsvWithBaseline(sampleWithNew, baseline);
    expect(failed.passed).toBe(false);
    expect(failed.detail).toContain("1 new vulnerability");
    expect(failed.detail).toContain("GHSA-5mfx-4wcx-rv27");
    expect(failed.detail).toContain("1 in baseline");
  });
});
