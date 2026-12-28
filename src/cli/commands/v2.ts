import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { detectDotnetProject } from "../../adapters/render.js";
import { spawnCrossPlatform } from "../../core/platform.js";
import { upsertManagedBlock } from "../../fs/managed-block.js";
import {
  collectUnsafeTrivialFiles,
  type GateCheckResult,
  runDotnetVulnCheck,
  tokenizeVerifyCommand,
} from "./check-gate.js";

export type V2Tool = "agents" | "claude" | "cursor";

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]*$/;
const TEST_FILE_REGEX =
  /(^|\/)(__tests__|tests?|spec|specs)(\/|$)|\.(test|spec)\.[a-z0-9]+$|Tests?\.(cs|java|go|py)$|_test\.go$/i;
const LOGIC_EXT_REGEX = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|cs|vb|fs|py|go|rs|java|kt|rb|php|sql)$/i;

export function parseV2Tool(raw?: string): V2Tool {
  const val = (raw ?? "agents").trim().toLowerCase();
  if (val === "agents" || val === "claude" || val === "cursor") return val;
  throw new Error(`Invalid tool '${raw}'. Valid values: agents, claude, cursor`);
}

function guidePathForTool(tool: V2Tool): string {
  if (tool === "claude") return "CLAUDE.md";
  if (tool === "cursor") return ".cursor/rules/spec-factory.mdc";
  return "AGENTS.md";
}

export function renderMinimalGuideBlock(options: { isDotnet?: boolean } = {}): string {
  const lines = [
    "## Spec Factory (Minimal)",
    "- **Plan in 1 file:** `spec-factory v2 new <slug>` creates `.specs/<slug>.md` (problem, changes, edge cases, risks).",
    "- **Verify with real evidence:** run `spec-factory v2 verify [slug] --cmd \"<test cmd>\"` before opening a PR.",
    "- **Logic changes need tests:** changing source files requires adding/updating a test or passing `--cmd`.",
    "- **Security baseline:** OWASP defaults, `shell: false`, no secrets, native dependency scans (`npm audit` / `dotnet-vuln`).",
  ];
  if (options.isDotnet) {
    lines.push(
      "- **.NET / C# note:** pair `codebase-memory-mcp` with `dotnet build` / `csharp-ls` for Roslyn semantics and run `dotnet list package --vulnerable --include-transitive`.",
    );
  }
  return lines.join("\n");
}

function resolveGitInfoExclude(projectRoot: string): string | null {
  const res = spawnCrossPlatform("git", ["rev-parse", "--git-path", "info/exclude"], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 5_000,
  });
  if (res.error || res.status !== 0) return null;
  const relOrAbs = (res.stdout || "").trim();
  if (!relOrAbs) return null;
  return path.isAbsolute(relOrAbs) ? relOrAbs : path.resolve(projectRoot, relOrAbs);
}

export function appendGitLocalExclude(projectRoot: string, entries: readonly string[]): string | null {
  const excludePath = resolveGitInfoExclude(projectRoot);
  if (!excludePath) return null;
  mkdirSync(path.dirname(excludePath), { recursive: true });
  const existing = existsSync(excludePath) ? readFileSync(excludePath, "utf8") : "";
  const existingLines = new Set(existing.split(/\r?\n/).map((line) => line.trim()));
  const toAdd = entries.filter((entry) => !existingLines.has(entry));
  if (toAdd.length === 0) return excludePath;

  const prefix = existing.length === 0 ? "" : existing.endsWith("\n") ? "" : "\n";
  const block = `${prefix}# spec-factory (--local)\n${toAdd.join("\n")}\n`;
  writeFileSync(excludePath, `${existing}${block}`, "utf8");
  return excludePath;
}

export interface V2InitOptions {
  tool?: string;
  local?: boolean;
  dryRun?: boolean;
  json?: boolean;
  targetDir?: string;
}

export function runV2Init(options: V2InitOptions = {}): number {
  const root = path.resolve(options.targetDir ?? process.cwd());
  const tool = parseV2Tool(options.tool);
  const guideRel = guidePathForTool(tool);
  const guideAbs = path.join(root, guideRel);
  const specsDir = path.join(root, ".specs");
  const isDotnet = detectDotnetProject(root);
  const inner = renderMinimalGuideBlock({ isDotnet });

  const existing = existsSync(guideAbs) ? readFileSync(guideAbs, "utf8") : null;
  const updated =
    tool === "cursor" && existing === null
      ? `---\ndescription: spec-factory minimal rules\nalwaysApply: true\n---\n\n${upsertManagedBlock(null, inner)}`
      : upsertManagedBlock(existing, inner);

  let excludedVia: string | null = null;
  if (!options.dryRun) {
    mkdirSync(path.dirname(guideAbs), { recursive: true });
    writeFileSync(guideAbs, updated, "utf8");
    mkdirSync(specsDir, { recursive: true });
    if (options.local) {
      const localEntries = [guideRel.replace(/\\/g, "/"), ".specs/"];
      if (tool === "cursor") localEntries.push(".cursor/rules/spec-factory.mdc");
      excludedVia = appendGitLocalExclude(root, Array.from(new Set(localEntries)));
    }
  }

  const files = [guideRel.replace(/\\/g, "/"), ".specs/"];
  if (options.json) {
    process.stdout.write(
      `${JSON.stringify({ command: "v2 init", ok: true, tool, local: Boolean(options.local), isDotnet, dryRun: Boolean(options.dryRun), files, excludedVia }, null, 2)}\n`,
    );
  } else {
    process.stdout.write(
      `${options.dryRun ? "[dry-run] " : ""}spec-factory v2 initialized (tool: ${tool}${options.local ? ", local/git-excluded" : ""})\n`,
    );
    for (const f of files) {
      process.stdout.write(`  [ensure] ${f}\n`);
    }
    if (options.local && !options.dryRun) {
      process.stdout.write(
        excludedVia
          ? `  [exclude] Added to local git exclude (${path.relative(root, excludedVia) || excludedVia}) — 0 PR noise.\n`
          : "  [warn] Not inside a git repo; skipped .git/info/exclude update.\n",
      );
    }
  }
  return 0;
}

export interface V2NewOptions {
  slug: string;
  trivial?: boolean;
  dryRun?: boolean;
  force?: boolean;
  json?: boolean;
  targetDir?: string;
}

export function runV2New(options: V2NewOptions): number {
  const slug = options.slug.trim();
  if (!SLUG_REGEX.test(slug)) {
    throw new Error(`Invalid slug '${slug}'. Use lowercase letters, digits, and hyphens only.`);
  }
  const root = path.resolve(options.targetDir ?? process.cwd());
  const relPath = `.specs/${slug}.md`;
  const absPath = path.join(root, ".specs", `${slug}.md`);
  if (existsSync(absPath) && !options.force) {
    if (options.json) {
      process.stdout.write(
        `${JSON.stringify({ command: "v2 new", ok: false, error: `File already exists: ${relPath}` }, null, 2)}\n`,
      );
    } else {
      process.stderr.write(`Error: ${relPath} already exists (use --force to overwrite).\n`);
    }
    return 2;
  }

  const content = options.trivial
    ? [
        "---",
        `id: ${slug}`,
        "tier: trivial",
        "---",
        "",
        `# ${slug}`,
        "",
        "## Change (docs/assets only)",
        "- What was updated:",
        "",
      ].join("\n")
    : [
        "---",
        `id: ${slug}`,
        "tier: standard",
        "---",
        "",
        `# ${slug}`,
        "",
        "## Problem",
        "- Why this change matters:",
        "",
        "## Expected Changes",
        "- Target files/modules:",
        "",
        "## Verifiable Criteria (Edge Cases)",
        "- Happy path:",
        "- Edge case / failure mode:",
        "",
        "## Risks",
        "- Security, data, or compatibility risks:",
        "",
      ].join("\n");

  if (!options.dryRun) {
    mkdirSync(path.dirname(absPath), { recursive: true });
    writeFileSync(absPath, content, "utf8");
  }

  if (options.json) {
    process.stdout.write(
      `${JSON.stringify({ command: "v2 new", ok: true, slug, trivial: Boolean(options.trivial), dryRun: Boolean(options.dryRun), file: relPath }, null, 2)}\n`,
    );
  } else {
    process.stdout.write(`${options.dryRun ? "[dry-run] " : ""}Created ${relPath}\n`);
  }
  return 0;
}

export function isTestFile(filePath: string): boolean {
  return TEST_FILE_REGEX.test(filePath.replace(/\\/g, "/"));
}

export function isLogicSourceFile(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  if (isTestFile(normalized)) return false;
  return LOGIC_EXT_REGEX.test(normalized);
}

export function getChangedFilesForVerify(projectRoot: string, baseRef = "origin/main"): string[] {
  const files = new Set<string>();
  const statusRes = spawnCrossPlatform("git", ["status", "--porcelain=v1", "-uall"], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 10_000,
  });
  if (!statusRes.error && statusRes.status === 0) {
    for (const rawLine of (statusRes.stdout || "").split(/\r?\n/)) {
      if (rawLine.length < 4) continue;
      const entry = rawLine.slice(3).trim();
      if (!entry) continue;
      for (const part of entry.split(" -> ")) {
        const clean = part.trim().replace(/^"|"$/g, "").replace(/\\/g, "/");
        if (clean) files.add(clean);
      }
    }
  }

  let diffRes = spawnCrossPlatform("git", ["diff", "--name-only", "--no-renames", `${baseRef}...HEAD`], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 10_000,
  });
  if (diffRes.error || diffRes.status !== 0) {
    diffRes = spawnCrossPlatform("git", ["diff", "--name-only", "--no-renames", "HEAD~1", "HEAD"], {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: 10_000,
    });
  }
  if (!diffRes.error && diffRes.status === 0) {
    for (const line of (diffRes.stdout || "").split(/\r?\n/)) {
      const clean = line.trim().replace(/\\/g, "/");
      if (clean) files.add(clean);
    }
  }

  return Array.from(files).sort();
}

function parseSpecMeta(content: string): { tier: "trivial" | "standard"; criteria: string[] } {
  let tier: "trivial" | "standard" = "standard";
  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
  if (fmMatch?.[1] && /^tier:\s*trivial\s*$/im.test(fmMatch[1])) {
    tier = "trivial";
  }
  const criteria: string[] = [];
  const sectionMatch = /^##\s+Verifiable Criteria[^\r\n]*\r?\n([\s\S]*?)(?=^##\s|\s*$)/im.exec(content);
  if (sectionMatch?.[1]) {
    for (const line of sectionMatch[1].split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed.startsWith("-")) criteria.push(trimmed);
    }
  }
  return { tier, criteria };
}

function runNativeNpmAudit(projectRoot: string): GateCheckResult {
  if (!existsSync(path.join(projectRoot, "package-lock.json"))) {
    return { name: "npm-audit", passed: true, detail: "Skipped (no package-lock.json)" };
  }
  const proc = spawnCrossPlatform("npm", ["audit", "--omit=dev", "--json"], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 30_000,
  });
  if (proc.error) {
    return { name: "npm-audit", passed: false, detail: `Failed to run npm audit: ${proc.error.message}` };
  }
  try {
    const parsed = JSON.parse(proc.stdout || "{}") as {
      metadata?: { vulnerabilities?: { high?: number; critical?: number } };
    };
    const high = parsed.metadata?.vulnerabilities?.high ?? 0;
    const critical = parsed.metadata?.vulnerabilities?.critical ?? 0;
    if (high > 0 || critical > 0) {
      return { name: "npm-audit", passed: false, detail: `Found ${critical} critical, ${high} high npm vulnerabilities` };
    }
    return { name: "npm-audit", passed: true, detail: "0 high/critical runtime vulnerabilities" };
  } catch {
    return { name: "npm-audit", passed: false, detail: "Unable to parse JSON from 'npm audit --omit=dev --json'" };
  }
}

export interface V2VerifyOptions {
  slug?: string;
  cmd?: string;
  base?: string;
  audit?: boolean;
  prSummary?: boolean;
  json?: boolean;
  targetDir?: string;
  changedFiles?: string[];
}

export interface V2VerifyResult {
  ok: boolean;
  tier: "trivial" | "standard";
  changedFiles: string[];
  logicFiles: string[];
  testFiles: string[];
  checks: GateCheckResult[];
  criteria: string[];
  prSummary?: string;
}

export function evaluateV2Verify(options: V2VerifyOptions = {}): V2VerifyResult {
  const root = path.resolve(options.targetDir ?? process.cwd());
  const checks: GateCheckResult[] = [];
  const changedFiles = options.changedFiles ?? getChangedFilesForVerify(root, options.base ?? "origin/main");

  let tier: "trivial" | "standard" = "standard";
  let criteria: string[] = [];
  if (options.slug) {
    if (!SLUG_REGEX.test(options.slug)) {
      throw new Error(`Invalid slug '${options.slug}'.`);
    }
    const specPath = path.join(root, ".specs", `${options.slug}.md`);
    if (existsSync(specPath)) {
      const parsed = parseSpecMeta(readFileSync(specPath, "utf8"));
      tier = parsed.tier;
      criteria = parsed.criteria;
      checks.push({ name: "spec", passed: true, detail: `Loaded .specs/${options.slug}.md (tier: ${tier})` });
    } else {
      checks.push({ name: "spec", passed: false, detail: `Missing .specs/${options.slug}.md` });
    }
  }

  const logicFiles = changedFiles.filter(isLogicSourceFile);
  const testFiles = changedFiles.filter(isTestFile);

  if (tier === "trivial") {
    const unsafe = collectUnsafeTrivialFiles(changedFiles);
    checks.push(
      unsafe.length === 0
        ? { name: "tier-safety", passed: true, detail: `Docs-only trivial diff (${changedFiles.length} file(s))` }
        : { name: "tier-safety", passed: false, detail: `Trivial tier blocked — non-doc/sensitive file(s): ${unsafe.join(", ")}` },
    );
  }

  let cmdPassed = false;
  if (options.cmd) {
    const parsed = tokenizeVerifyCommand(options.cmd);
    if (!parsed) {
      throw new Error(`Unsafe or invalid --cmd '${options.cmd}' (shell metacharacters and quotes are not allowed).`);
    }
    const proc = spawnCrossPlatform(parsed.bin, parsed.args, { cwd: root, encoding: "utf8", timeout: 120_000 });
    cmdPassed = !proc.error && proc.status === 0;
    checks.push(
      cmdPassed
        ? { name: "verify-cmd", passed: true, detail: `Passed: ${options.cmd}` }
        : { name: "verify-cmd", passed: false, detail: `Failed (exit ${proc.status ?? "err"}): ${options.cmd}` },
    );
  }

  if (logicFiles.length > 0) {
    const hasEvidence = testFiles.length > 0 || cmdPassed;
    checks.push(
      hasEvidence
        ? {
            name: "logic-evidence",
            passed: true,
            detail: `${logicFiles.length} logic file(s) backed by ${testFiles.length} test file(s)${cmdPassed ? " + passing --cmd" : ""}`,
          }
        : {
            name: "logic-evidence",
            passed: false,
            detail: `${logicFiles.length} logic file(s) changed with 0 test files touched and no passing --cmd (${logicFiles.slice(0, 5).join(", ")})`,
          },
    );
  } else {
    checks.push({ name: "logic-evidence", passed: true, detail: "No logic source files changed" });
  }

  if (options.audit !== false) {
    if (existsSync(path.join(root, "package-lock.json"))) {
      checks.push(runNativeNpmAudit(root));
    }
    if (detectDotnetProject(root)) {
      checks.push(runDotnetVulnCheck(root));
    }
  }

  const ok = checks.every((c) => c.passed);
  const result: V2VerifyResult = { ok, tier, changedFiles, logicFiles, testFiles, checks, criteria };
  if (options.prSummary) {
    const lines = [
      `## spec-factory verify: ${ok ? "PASSED" : "FAILED"}`,
      "",
      `- **Files changed:** ${changedFiles.length} (${logicFiles.length} logic, ${testFiles.length} test)`,
      ...checks.map((c) => `- [${c.passed ? "x" : " "}] **${c.name}**: ${c.detail}`),
    ];
    if (criteria.length > 0) {
      lines.push("", "### Spec Criteria", ...criteria);
    }
    result.prSummary = `${lines.join("\n")}\n`;
  }
  return result;
}

export function runV2Verify(options: V2VerifyOptions = {}): number {
  const result = evaluateV2Verify(options);
  if (options.json) {
    process.stdout.write(`${JSON.stringify({ command: "v2 verify", ...result }, null, 2)}\n`);
  } else if (options.prSummary && result.prSummary) {
    process.stdout.write(result.prSummary);
  } else {
    process.stdout.write(
      `spec-factory v2 verify ${result.ok ? "PASSED" : "FAILED"} (${result.checks.length} checks, ${result.changedFiles.length} changed file(s))\n`,
    );
    for (const c of result.checks) {
      process.stdout.write(`  [${c.passed ? "OK" : "FAIL"}] ${c.name}: ${c.detail}\n`);
    }
  }
  return result.ok ? 0 : 1;
}
