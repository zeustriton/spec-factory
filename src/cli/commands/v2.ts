import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { detectDotnetProject } from "../../adapters/render.js";
import { inspectDotnetProjects } from "../../core/dotnet.js";
import { spawnCrossPlatform } from "../../core/platform.js";
import { extractManagedBlock, upsertManagedBlock, wrapManagedBlock } from "../../fs/managed-block.js";
import {
  collectUnsafeTrivialFiles,
  type GateCheckResult,
  runDotnetVulnCheck,
} from "./check-gate.js";

export type V2Tool = "agents" | "claude" | "cursor";
export type V2Scope = "working" | "staged" | "branch";

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]*$/;
const TEST_FILE_REGEX =
  /(^|\/)(__tests__|tests?|spec|specs)(\/|$)|\.(test|spec)\.[a-z0-9]+$|Tests?\.(cs|java|go|py)$|_test\.go$/i;
const LOGIC_EXT_REGEX = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|cs|vb|fs|py|go|rs|java|kt|rb|php|sql)$/i;
const UNSAFE_CMD_META_REGEX = /[\r\n\0&|;><$`%!^]/;

export function parseV2Tool(raw?: string): V2Tool {
  const val = (raw ?? "agents").trim().toLowerCase();
  if (val === "agents" || val === "claude" || val === "cursor") return val;
  throw new Error(`Invalid tool '${raw}'. Valid values: agents, claude, cursor`);
}

export function parseV2Scope(raw?: string): V2Scope {
  const val = (raw ?? "working").trim().toLowerCase();
  if (val === "working" || val === "staged" || val === "branch") return val;
  throw new Error(`Invalid scope '${raw}'. Valid values: working, staged, branch`);
}

export function tokenizeSafeCommand(raw: string): { bin: string; args: string[] } | null {
  if (!raw || UNSAFE_CMD_META_REGEX.test(raw)) return null;
  const tokens: string[] = [];
  let current = "";
  let quote: '"' | "'" | null = null;
  let inToken = false;

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]!;
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      inToken = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (inToken) {
        tokens.push(current);
        current = "";
        inToken = false;
      }
      continue;
    }
    current += ch;
    inToken = true;
  }

  if (quote !== null) return null;
  if (inToken) tokens.push(current);
  if (tokens.length === 0 || !tokens[0]) return null;
  return { bin: tokens[0], args: tokens.slice(1) };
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
    "- **Logic changes need proof:** execute tests with `--cmd` (touching a test file alone is reported as unverified).",
    "- **Security baseline:** OWASP defaults, `shell: false`, no secrets, native dependency scans (`npm audit` / `dotnet-vuln`).",
  ];
  if (options.isDotnet) {
    lines.push(
      "- **.NET / C# note:** pair `codebase-memory-mcp` with `dotnet build` / `csharp-ls` for Roslyn semantics and run `dotnet list package --vulnerable --include-transitive`.",
    );
  }
  return lines.join("\n");
}

function resolveGitPath(projectRoot: string, subPath: string): string | null {
  const res = spawnCrossPlatform("git", ["rev-parse", "--git-path", subPath], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 5_000,
  });
  if (res.error || res.status !== 0) return null;
  const relOrAbs = (res.stdout || "").trim();
  if (!relOrAbs) return null;
  return path.isAbsolute(relOrAbs) ? path.resolve(relOrAbs) : path.resolve(projectRoot, relOrAbs);
}

function resolveGitDirFile(projectRoot: string, fileName: string): string | null {
  const res = spawnCrossPlatform("git", ["rev-parse", "--git-dir"], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 5_000,
  });
  if (res.error || res.status !== 0) return null;
  const rawDir = (res.stdout || "").trim();
  if (!rawDir) return null;
  const gitDir = path.isAbsolute(rawDir) ? path.resolve(rawDir) : path.resolve(projectRoot, rawDir);
  return path.join(gitDir, fileName);
}

export function readSavedVerifyCommand(projectRoot: string): string | null {
  const cfgPath = resolveGitDirFile(projectRoot, "spec-factory-config.json");
  if (!cfgPath || !existsSync(cfgPath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(cfgPath, "utf8")) as { verifyCmd?: unknown };
    return typeof parsed.verifyCmd === "string" && parsed.verifyCmd.trim() ? parsed.verifyCmd.trim() : null;
  } catch {
    return null;
  }
}

export function writeSavedVerifyCommand(projectRoot: string, cmd: string): string | null {
  const cfgPath = resolveGitDirFile(projectRoot, "spec-factory-config.json");
  if (!cfgPath) return null;
  try {
    mkdirSync(path.dirname(cfgPath), { recursive: true });
    writeFileSync(cfgPath, `${JSON.stringify({ verifyCmd: cmd }, null, 2)}\n`, "utf8");
    return cfgPath;
  } catch {
    return null;
  }
}

export function detectDefaultVerifyCommand(
  projectRoot: string,
): { label: string; bin: string; args: string[] } | null {
  const pkgPath = path.join(projectRoot, "package.json");
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { scripts?: { test?: unknown } };
      const testScript = typeof pkg.scripts?.test === "string" ? pkg.scripts.test.trim() : "";
      if (testScript && !/no test specified/i.test(testScript)) {
        return { label: "npm test", bin: "npm", args: ["test"] };
      }
    } catch {
      // Ignore unreadable/malformed package.json
    }
  }
  const dotnetInfo = inspectDotnetProjects(projectRoot);
  if (dotnetInfo.style === "sdk" || dotnetInfo.style === "mixed") {
    const sdkSet = new Set(dotnetInfo.sdkProjects);
    const sdkTestProjects = dotnetInfo.testProjects.filter((p) => sdkSet.has(p));
    if (sdkTestProjects.length === 1) {
      const target = sdkTestProjects[0]!;
      return { label: `dotnet test ${target}`, bin: "dotnet", args: ["test", target] };
    }
    if (sdkTestProjects.length > 1 && dotnetInfo.style === "sdk") {
      return { label: "dotnet test", bin: "dotnet", args: ["test"] };
    }
  }
  return null;
}

export function isGitTracked(projectRoot: string, relativePath: string): boolean {
  const res = spawnCrossPlatform("git", ["ls-files", "--error-unmatch", relativePath], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 5_000,
  });
  return !res.error && res.status === 0;
}

export function appendGitLocalExclude(projectRoot: string, entries: readonly string[]): string | null {
  const excludePath = resolveGitPath(projectRoot, "info/exclude");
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
  force?: boolean;
  dryRun?: boolean;
  json?: boolean;
  targetDir?: string;
}

export function runV2Init(options: V2InitOptions = {}): number {
  const root = path.resolve(options.targetDir ?? process.cwd());
  const tool = parseV2Tool(options.tool);
  const guideRel = guidePathForTool(tool).replace(/\\/g, "/");
  const guideAbs = path.join(root, guideRel);
  const specsDir = path.join(root, ".specs");
  const isDotnet = detectDotnetProject(root);
  const inner = renderMinimalGuideBlock({ isDotnet });
  const targetBlock = wrapManagedBlock(inner);

  const existing = existsSync(guideAbs) ? readFileSync(guideAbs, "utf8") : null;
  const guideTracked = isGitTracked(root, guideRel);
  const existingBlock = existing ? extractManagedBlock(existing) : null;
  const blockDiffers = existingBlock !== null && existingBlock.replace(/\r\n/g, "\n") !== targetBlock;

  if (options.local && guideTracked && !options.force) {
    const candidates: V2Tool[] = (["cursor", "claude", "agents"] as const).filter((t) => t !== tool);
    const untrackedAlt = candidates.find((t) => !isGitTracked(root, guidePathForTool(t)));
    const hint = untrackedAlt
      ? `Try: spec-factory v2 init --local --tool ${untrackedAlt}  (or pass --force to update ${guideRel})`
      : `Pass --force to update ${guideRel} in place.`;
    const msg = `${guideRel} is already tracked by git; .git/info/exclude only hides untracked files. ${hint}`;
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ command: "v2 init", ok: false, error: msg, tracked: true, ...(untrackedAlt ? { suggestedTool: untrackedAlt } : {}) }, null, 2)}\n`);
    } else {
      process.stderr.write(`Error: ${msg}\n`);
    }
    return 2;
  }

  if (blockDiffers && !options.force) {
    const msg = `${guideRel} already contains a different spec-factory managed block (e.g. v1 or custom). Pass --force to replace it.`;
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ command: "v2 init", ok: false, error: msg, conflict: true }, null, 2)}\n`);
    } else {
      process.stderr.write(`Error: ${msg}\n`);
    }
    return 2;
  }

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
      const localEntries = guideTracked ? [".specs/"] : [guideRel, ".specs/"];
      excludedVia = appendGitLocalExclude(root, localEntries);
    }
  }

  const files = [guideRel, ".specs/"];
  const zeroPrNoise = Boolean(options.local && !guideTracked && excludedVia !== null);
  if (options.json) {
    process.stdout.write(
      `${JSON.stringify({ command: "v2 init", ok: true, tool, local: Boolean(options.local), guideTracked, zeroPrNoise, isDotnet, dryRun: Boolean(options.dryRun), files, excludedVia }, null, 2)}\n`,
    );
  } else {
    process.stdout.write(
      `${options.dryRun ? "[dry-run] " : ""}spec-factory v2 initialized (tool: ${tool}${options.local ? ", local" : ""})\n`,
    );
    for (const f of files) {
      process.stdout.write(`  [ensure] ${f}\n`);
    }
    if (options.local && !options.dryRun) {
      if (!excludedVia) {
        process.stdout.write("  [warn] Not inside a git repo; skipped .git/info/exclude update.\n");
      } else {
        const relExclude = path.relative(root, excludedVia);
        const locationLabel = relExclude.startsWith("..") ? `common git dir: ${excludedVia}` : relExclude || excludedVia;
        process.stdout.write(`  [exclude] Updated ${locationLabel}\n`);
        process.stdout.write(
          guideTracked
            ? `  [note] ${guideRel} is tracked by git — your diff will still show changes to it (.specs/ is excluded).\n`
            : "  [ok] Untracked guide + .specs/ excluded locally.\n",
        );
      }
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

export interface DiffCollectResult {
  scope: V2Scope;
  baseUsed?: string;
  baseError?: string;
  files: string[];
}

export function getChangedFilesForVerify(
  projectRoot: string,
  options: { scope?: V2Scope; base?: string } = {},
): DiffCollectResult {
  const scope = options.scope ?? (options.base ? "branch" : "working");
  const files = new Set<string>();

  if (scope === "staged") {
    const res = spawnCrossPlatform("git", ["diff", "--cached", "--name-only", "--no-renames"], {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: 10_000,
    });
    if (!res.error && res.status === 0) {
      for (const line of (res.stdout || "").split(/\r?\n/)) {
        const clean = line.trim().replace(/\\/g, "/");
        if (clean) files.add(clean);
      }
    }
    return { scope, files: Array.from(files).sort() };
  }

  // Always include working tree + untracked for 'working' and 'branch'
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

  if (scope === "branch") {
    const baseRef = options.base ?? "origin/main";
    const diffRes = spawnCrossPlatform("git", ["diff", "--name-only", "--no-renames", `${baseRef}...HEAD`], {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: 10_000,
    });
    if (diffRes.error || diffRes.status !== 0) {
      return {
        scope,
        baseUsed: baseRef,
        baseError: `Base ref '${baseRef}' could not be diffed (no silent HEAD~1 fallback; pass a valid --base <ref>).`,
        files: Array.from(files).sort(),
      };
    }
    for (const line of (diffRes.stdout || "").split(/\r?\n/)) {
      const clean = line.trim().replace(/\\/g, "/");
      if (clean) files.add(clean);
    }
    return { scope, baseUsed: baseRef, files: Array.from(files).sort() };
  }

  return { scope, files: Array.from(files).sort() };
}

function parseSpecMeta(content: string): { tier: "trivial" | "standard"; criteria: string[] } {
  let tier: "trivial" | "standard" = "standard";
  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
  if (fmMatch?.[1] && /^tier:\s*trivial\s*$/im.test(fmMatch[1])) {
    tier = "trivial";
  }
  const criteria: string[] = [];
  let inCriteria = false;
  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (/^##\s+Verifiable Criteria\b/i.test(trimmed)) {
      inCriteria = true;
      continue;
    }
    if (inCriteria && /^##\s+/.test(trimmed)) {
      break;
    }
    if (inCriteria && /^[-*+]\s+\S/.test(trimmed)) {
      criteria.push(trimmed);
    }
  }
  return { tier, criteria };
}

interface StoredSpecStatus {
  status: "PASSED" | "FAILED" | "UNVERIFIED";
  cmdExitCode: number | null;
  scope: V2Scope;
  updatedAt: string;
}

function readStatusStore(projectRoot: string): Record<string, StoredSpecStatus> {
  const storePath = resolveGitDirFile(projectRoot, "spec-factory-status.json");
  if (!storePath || !existsSync(storePath)) return {};
  try {
    const parsed = JSON.parse(readFileSync(storePath, "utf8")) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, StoredSpecStatus>)
      : {};
  } catch {
    return {};
  }
}

function writeSpecStatus(projectRoot: string, slug: string, entry: StoredSpecStatus): void {
  const storePath = resolveGitDirFile(projectRoot, "spec-factory-status.json");
  if (!storePath) return;
  try {
    const store = readStatusStore(projectRoot);
    store[slug] = entry;
    mkdirSync(path.dirname(storePath), { recursive: true });
    writeFileSync(storePath, `${JSON.stringify(store, null, 2)}\n`, "utf8");
  } catch {
    // Non-fatal: per-worktree status cache lives inside git-dir
  }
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

export interface AuditBaseline {
  ignoreIds: Set<string>;
}

export function parseAuditBaseline(raw: string): AuditBaseline {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid audit baseline JSON (expected object with ignoreIds array)");
  }
  const obj = parsed as { ignoreIds?: unknown };
  if (obj.ignoreIds !== undefined && !Array.isArray(obj.ignoreIds)) {
    throw new Error("Invalid audit baseline JSON (ignoreIds must be an array of strings)");
  }
  const ignoreIds = new Set<string>();
  for (const item of obj.ignoreIds ?? []) {
    if (typeof item !== "string" || !item.trim()) {
      throw new Error("Invalid audit baseline JSON (each ignoreIds entry must be a non-empty string)");
    }
    ignoreIds.add(item.trim().toLowerCase());
  }
  return { ignoreIds };
}

export function evaluateOsvWithBaseline(rawJson: string, baseline?: AuditBaseline): GateCheckResult {
  const parsed = JSON.parse(rawJson || "{}") as {
    results?: Array<{
      packages?: Array<{
        package?: { name?: string };
        vulnerabilities?: Array<{ id?: string; aliases?: string[] }>;
      }>;
    }>;
  };
  const newVulns: string[] = [];
  const baselinedVulns: string[] = [];
  for (const res of parsed.results ?? []) {
    for (const pkg of res.packages ?? []) {
      for (const v of pkg.vulnerabilities ?? []) {
        const id = (v.id ?? "UNKNOWN").trim();
        const keys = [id, ...(v.aliases ?? [])].map((k) => k.trim().toLowerCase());
        const isIgnored = baseline ? keys.some((k) => baseline.ignoreIds.has(k)) : false;
        if (isIgnored) {
          baselinedVulns.push(id);
        } else {
          newVulns.push(pkg.package?.name ? `${id} (${pkg.package.name})` : id);
        }
      }
    }
  }
  if (newVulns.length > 0) {
    return {
      name: "osv-scanner",
      passed: false,
      detail: `Found ${newVulns.length} new vulnerability(ies): ${newVulns.slice(0, 6).join(", ")}${baselinedVulns.length > 0 ? ` (${baselinedVulns.length} in baseline)` : ""}`,
    };
  }
  return {
    name: "osv-scanner",
    passed: true,
    detail:
      baselinedVulns.length > 0
        ? `0 new vulnerabilities (${baselinedVulns.length} known pre-existing in baseline)`
        : "0 known vulnerabilities (OSV)",
  };
}

function runBaselinedOsvCheck(projectRoot: string, baseline?: AuditBaseline): GateCheckResult {
  const proc = spawnCrossPlatform(
    "osv-scanner",
    ["scan", "source", "--format=json", "--allow-no-lockfiles", "-r", projectRoot],
    { cwd: projectRoot, encoding: "utf8", timeout: 30_000, maxBuffer: 10 * 1024 * 1024 },
  );
  if (proc.error) {
    const code = (proc.error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return { name: "osv-scanner", passed: true, detail: "Skipped (osv-scanner not installed on PATH)" };
    }
    return { name: "osv-scanner", passed: false, detail: `Failed to execute osv-scanner: ${proc.error.message}` };
  }
  try {
    return evaluateOsvWithBaseline(proc.stdout || "{}", baseline);
  } catch {
    return { name: "osv-scanner", passed: false, detail: "Unable to parse JSON output from 'osv-scanner'" };
  }
}

export interface V2VerifyOptions {
  slug?: string;
  cmd?: string;
  saveCmd?: boolean;
  autoCmd?: boolean;
  scope?: string;
  base?: string;
  allowUnverified?: boolean;
  strict?: boolean;
  audit?: boolean;
  auditBaseline?: string;
  prSummary?: boolean;
  json?: boolean;
  targetDir?: string;
  changedFiles?: string[];
}

export type EvidenceStatus = "verified" | "unverified" | "missing" | "not-needed";

export interface V2VerifyResult {
  ok: boolean;
  scope: V2Scope;
  baseUsed?: string;
  tier: "trivial" | "standard";
  evidenceStatus: EvidenceStatus;
  cmdExecuted: string | null;
  cmdExitCode: number | null;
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
  const requestedScope = options.scope ? parseV2Scope(options.scope) : options.base ? "branch" : "working";

  let changedFiles: string[];
  let scope: V2Scope = requestedScope;
  let baseUsed: string | undefined = options.base;
  if (options.changedFiles !== undefined) {
    changedFiles = options.changedFiles;
  } else {
    const diff = getChangedFilesForVerify(root, {
      scope: requestedScope,
      ...(options.base !== undefined ? { base: options.base } : {}),
    });
    scope = diff.scope;
    baseUsed = diff.baseUsed;
    changedFiles = diff.files;
    if (diff.baseError) {
      checks.push({ name: "diff-base", passed: false, detail: diff.baseError });
    }
  }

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
  let cmdExitCode: number | null = null;
  let cmdExecuted: string | null = null;
  const savedCmd = !options.cmd && options.autoCmd !== false && options.changedFiles === undefined
    ? readSavedVerifyCommand(root)
    : null;
  const explicitOrSavedCmd = options.cmd ?? savedCmd;
  const shouldAutoCmd =
    !explicitOrSavedCmd &&
    logicFiles.length > 0 &&
    (options.autoCmd === true || (options.autoCmd !== false && options.changedFiles === undefined));
  const defaultCmd = shouldAutoCmd ? detectDefaultVerifyCommand(root) : null;

  if (explicitOrSavedCmd) {
    const parsed = tokenizeSafeCommand(explicitOrSavedCmd);
    if (!parsed) {
      throw new Error(`Unsafe or invalid --cmd '${explicitOrSavedCmd}' (shell metacharacters or unclosed quotes are not allowed).`);
    }
    if (options.cmd && options.saveCmd) {
      writeSavedVerifyCommand(root, options.cmd);
    }
    cmdExecuted = explicitOrSavedCmd;
    const proc = spawnCrossPlatform(parsed.bin, parsed.args, { cwd: root, encoding: "utf8", timeout: 120_000 });
    cmdExitCode = proc.status;
    cmdPassed = !proc.error && proc.status === 0;
    const sourceTag = options.cmd ? "" : " (saved local cmd)";
    checks.push(
      cmdPassed
        ? { name: "verify-cmd", passed: true, detail: `Passed (exit 0)${sourceTag}: ${explicitOrSavedCmd}` }
        : { name: "verify-cmd", passed: false, detail: `Failed (exit ${proc.status ?? "err"})${sourceTag}: ${explicitOrSavedCmd}` },
    );
  } else if (defaultCmd) {
    cmdExecuted = defaultCmd.label;
    const proc = spawnCrossPlatform(defaultCmd.bin, defaultCmd.args, { cwd: root, encoding: "utf8", timeout: 120_000 });
    cmdExitCode = proc.status;
    cmdPassed = !proc.error && proc.status === 0;
    checks.push(
      cmdPassed
        ? { name: "verify-cmd", passed: true, detail: `Auto-detected & passed (exit 0): ${defaultCmd.label}` }
        : { name: "verify-cmd", passed: false, detail: `Auto-detected & failed (exit ${proc.status ?? "err"}): ${defaultCmd.label}` },
    );
  }

  const requireVerified = options.allowUnverified !== true;
  let evidenceStatus: EvidenceStatus = "not-needed";
  if (logicFiles.length > 0) {
    if (cmdPassed) {
      evidenceStatus = "verified";
      checks.push({
        name: "logic-evidence",
        passed: true,
        detail: `VERIFIED: ${logicFiles.length} logic file(s) backed by passing '${cmdExecuted}' (exit 0) and ${testFiles.length} test file(s)`,
      });
    } else if (testFiles.length > 0 && !requireVerified) {
      evidenceStatus = "unverified";
      checks.push({
        name: "logic-evidence",
        passed: true,
        detail: `UNVERIFIED (--allow-unverified): ${logicFiles.length} logic file(s) + ${testFiles.length} test file(s) in diff, no passing test command executed`,
      });
    } else if (testFiles.length > 0 && requireVerified) {
      evidenceStatus = "unverified";
      checks.push({
        name: "logic-evidence",
        passed: false,
        detail: `UNVERIFIED: ${testFiles.length} test file(s) changed, but no passing test command executed (pass --cmd, configure package.json scripts.test, or use --allow-unverified)`,
      });
    } else {
      evidenceStatus = "missing";
      const dotnetInfo = detectDotnetProject(root) ? inspectDotnetProjects(root) : null;
      const hint =
        dotnetInfo?.style === "legacy-framework"
          ? " (legacy .NET Framework detected — configure MSBuild/VSTest once with --cmd \"<cmd>\" --save-cmd)"
          : dotnetInfo && dotnetInfo.testProjects.length === 0
            ? " (no SDK test project detected — pass --cmd \"<cmd>\" --save-cmd)"
            : " (pass --cmd \"<cmd>\" --save-cmd)";
      checks.push({
        name: "logic-evidence",
        passed: false,
        detail: `${logicFiles.length} logic file(s) changed with 0 test files touched and no passing test command (${logicFiles.slice(0, 5).join(", ")})${hint}`,
      });
    }
  } else {
    checks.push({ name: "logic-evidence", passed: true, detail: "No logic source files changed" });
  }

  if (options.audit !== false) {
    let baseline: AuditBaseline | undefined;
    if (options.auditBaseline) {
      const baselinePath = path.resolve(root, options.auditBaseline);
      if (!existsSync(baselinePath)) {
        throw new Error(`Audit baseline file not found: ${options.auditBaseline}`);
      }
      baseline = parseAuditBaseline(readFileSync(baselinePath, "utf8"));
    }
    if (existsSync(path.join(root, "package-lock.json"))) {
      checks.push(runNativeNpmAudit(root));
    }
    if (detectDotnetProject(root)) {
      checks.push(runDotnetVulnCheck(root));
    }
    if (baseline) {
      checks.push(runBaselinedOsvCheck(root, baseline));
    }
  }

  const ok = checks.every((c) => c.passed);
  if (options.slug && options.changedFiles === undefined) {
    const storedStatus: StoredSpecStatus["status"] = !ok
      ? "FAILED"
      : evidenceStatus === "unverified"
        ? "UNVERIFIED"
        : "PASSED";
    writeSpecStatus(root, options.slug, {
      status: storedStatus,
      cmdExitCode,
      scope,
      updatedAt: new Date().toISOString(),
    });
  }

  const result: V2VerifyResult = {
    ok,
    scope,
    ...(baseUsed ? { baseUsed } : {}),
    tier,
    evidenceStatus,
    cmdExecuted,
    cmdExitCode,
    changedFiles,
    logicFiles,
    testFiles,
    checks,
    criteria,
  };
  if (options.prSummary) {
    const scopeLabel = scope === "branch" ? `branch vs ${baseUsed ?? "origin/main"}` : scope;
    const headline = !ok ? "FAILED" : evidenceStatus === "unverified" ? "PASSED (UNVERIFIED)" : "PASSED";
    const lines = [
      `## spec-factory verify: ${headline}`,
      "",
      `- **Scope:** \`${scopeLabel}\` · **Files changed:** ${changedFiles.length} (${logicFiles.length} logic, ${testFiles.length} test) · **Evidence:** \`${evidenceStatus}\``,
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
    const scopeLabel = result.scope === "branch" ? `branch vs ${result.baseUsed ?? "origin/main"}` : result.scope;
    const headline = !result.ok
      ? "FAILED"
      : result.evidenceStatus === "unverified"
        ? "PASSED (UNVERIFIED)"
        : "PASSED";
    process.stdout.write(
      `spec-factory v2 verify ${headline} [scope: ${scopeLabel}] (${result.checks.length} checks, ${result.changedFiles.length} changed file(s))\n`,
    );
    for (const c of result.checks) {
      process.stdout.write(`  [${c.passed ? "OK" : "FAIL"}] ${c.name}: ${c.detail}\n`);
    }
  }
  return result.ok ? 0 : 1;
}

export function runV2List(options: { targetDir?: string; json?: boolean } = {}): number {
  const root = path.resolve(options.targetDir ?? process.cwd());
  const specsDir = path.join(root, ".specs");
  if (!existsSync(specsDir)) {
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ command: "v2 list", specs: [] }, null, 2)}\n`);
    } else {
      process.stdout.write("No .specs/ directory found.\n");
    }
    return 0;
  }
  const store = readStatusStore(root);
  const specs = readdirSync(specsDir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((file) => {
      const slug = file.replace(/\.md$/, "");
      const meta = parseSpecMeta(readFileSync(path.join(specsDir, file), "utf8"));
      const last = store[slug];
      return {
        slug,
        tier: meta.tier,
        status: last?.status ?? "not-run",
        cmdExitCode: last?.cmdExitCode ?? null,
        scope: last?.scope ?? null,
        updatedAt: last?.updatedAt ?? null,
      };
    });

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ command: "v2 list", specs }, null, 2)}\n`);
  } else if (specs.length === 0) {
    process.stdout.write("No open specs in .specs/.\n");
  } else {
    process.stdout.write(`Open specs (${specs.length}):\n`);
    for (const s of specs) {
      const exitNote = s.cmdExitCode !== null ? ` (cmd exit ${s.cmdExitCode})` : "";
      process.stdout.write(`  - ${s.slug.padEnd(20)} [${s.tier}] ${s.status}${exitNote}\n`);
    }
  }
  return 0;
}
