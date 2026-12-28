import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { detectDotnetProject } from "../../adapters/render.js";
import { inspectDotnetProjects, runDotnetVulnScan } from "../../core/dotnet.js";
import { spawnCrossPlatform } from "../../core/platform.js";
import { type ChangeTier, parseChangeTier } from "./new-change.js";

export const GATE_DISCLAIMER =
  "Mechanical checks verify structure, scans, and recorded evidence — business correctness still requires domain/human acceptance.";

export interface GateCheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

export interface GateEvaluation {
  ok: boolean;
  tier: ChangeTier;
  targetDir: string;
  checks: GateCheckResult[];
  failures: string[];
  disclaimer: string;
}

export interface CheckGateOptions {
  targetDir: string;
  tier?: string;
  strictTrace?: boolean;
  verifyCmd?: string;
  json?: boolean;
  audit?: boolean;
  projectRoot?: string;
  changedFiles?: string[];
}

const VERDICT_PASS_REGEX = /\*\*Verdict\*\*:\s*`?PASS`?\s*$|^\s*Verdict:\s*`?PASS`?\s*$/im;
const VERDICT_APPROVED_REGEX = /\*\*Verdict\*\*:\s*`?APPROVED`?\s*$|^\s*Verdict:\s*`?APPROVED`?\s*$/im;
const REVIEWER_SESSION_REGEX = /\*\*Reviewer Session(?: ID)?\*\*:\s*(.+)$/im;
const BUILDER_SESSION_REGEX = /\*\*Builder Session(?: ID)?\*\*:\s*(.+)$/im;
const BUILDER_FROM_REGEX = /\*\*From Role\*\*:\s*(.+)$/im;
const BLOCKING_MARKER_REGEX = /^\s*-\s*\[!\]/m;
const UNCHECKED_ITEM_REGEX = /^\s*-\s*\[\s\]/m;

const PLACEHOLDER_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: "<fill in>", regex: /<fill in>/i },
  { label: "<YYYY-MM-DD>", regex: /<YYYY-MM-DD>/ },
  { label: "<change-slug>", regex: /<change-slug>/ },
  { label: "<Feature Name>", regex: /<Feature Name>/ },
  { label: "<must differ", regex: /<must differ/i },
  { label: "<###-feature-slug>", regex: /<###-feature-slug>/ },
  { label: "<id>", regex: /<id>/ },
  { label: "<command>", regex: /<command>/ },
  { label: "<Change Title>", regex: /<Change Title>/ },
  { label: "<builder-session-id>", regex: /<builder-session-id>/i },
];

const REQUIREMENT_ID_REGEX = /\bFR-\d{3}\b/;
const REQUIREMENT_ID_GLOBAL_REGEX = /\bFR-\d{3}\b/g;
const NON_GOALS_REGEX = /^##\s+(?:Non-Goals|Out of Scope)\b/im;
const DELTA_SECTION_REGEX = /^##\s+(?:ADDED|MODIFIED|REMOVED)\s+Requirements\b/im;
const SKIP_SPECS_REGEX = /^skip_specs:\s*true\b/im;
const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const TIER_LINE_REGEX = /^tier:\s*(trivial|standard|critical)\s*$/im;
const QA_EVIDENCE_REGEX = /(?:verification evidence|exit code\s*[:|]?\s*`?0`?|tests?\s+passed|\bnpm test\b|\bdotnet test\b|\bpytest\b)/i;
const TRIVIAL_SAFE_EXT_REGEX = /\.(?:md|markdown|txt|rst|svg|png|jpg|jpeg|gif|webp|ico)$/i;
const TRIVIAL_BLOCKED_SEGMENT_REGEX =
  /(?:^|\/)(?:\.github|\.spec-factory|\.claude|\.opencode|\.agents|\.cursor|\.orca|src|auth|crypto|security)(?:\/|$)/i;
const TRIVIAL_BLOCKED_FILE_REGEX =
  /(?:^|\/)(?:AGENTS\.md|CLAUDE\.md|\.env(?:\..+)?|package\.json|package-lock\.json|tsconfig\.json|.*secret.*|.*token.*|.*credential.*)$/i;
const UNSAFE_VERIFY_CHARS_REGEX = /[&|;><$`%!^\0\r\n()"']/;

export function parseSkipSpecsFromFrontmatter(content: string | null): boolean {
  if (!content) return false;
  const fm = FRONTMATTER_REGEX.exec(content);
  if (!fm?.[1]) return false;
  return SKIP_SPECS_REGEX.test(fm[1]);
}

export function parseTierFromFrontmatter(content: string | null): ChangeTier | null {
  if (!content) return null;
  const fm = FRONTMATTER_REGEX.exec(content);
  if (!fm?.[1]) return null;
  const match = TIER_LINE_REGEX.exec(fm[1]);
  return match?.[1] ? (match[1].toLowerCase() as ChangeTier) : null;
}

export function extractRequirementIds(content: string | null): string[] {
  if (!content) return [];
  const matches = content.match(REQUIREMENT_ID_GLOBAL_REGEX) ?? [];
  return [...new Set(matches)].sort();
}

export function collectUnsafeTrivialFiles(changedFiles: readonly string[]): string[] {
  const unsafe: string[] = [];
  for (const rawEntry of changedFiles) {
    const parts = rawEntry.split(" -> ").map((p) => p.trim().replace(/^"|"$/g, "").replace(/\\/g, "/"));
    for (const file of parts) {
      if (!file) continue;
      const isSafeExt = TRIVIAL_SAFE_EXT_REGEX.test(file);
      const isBlockedPath = TRIVIAL_BLOCKED_SEGMENT_REGEX.test(file) || TRIVIAL_BLOCKED_FILE_REGEX.test(file);
      if (!isSafeExt || isBlockedPath) {
        unsafe.push(file);
      }
    }
  }
  return [...new Set(unsafe)];
}

export function tokenizeVerifyCommand(command: string): { bin: string; args: string[] } | null {
  const trimmed = command.trim();
  if (!trimmed || UNSAFE_VERIFY_CHARS_REGEX.test(trimmed)) {
    return null;
  }
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const bin = tokens[0];
  if (!bin) return null;
  return { bin, args: tokens.slice(1) };
}

function getGitChangedFiles(projectRoot: string): { inRepo: boolean; files: string[] } {
  const statusRes = spawnCrossPlatform("git", ["status", "--porcelain=v1", "-uall"], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 10_000,
  });
  if (statusRes.error || statusRes.status !== 0) {
    return { inRepo: false, files: [] };
  }
  const files = (statusRes.stdout || "")
    .split(/\r?\n/)
    .map((line) => line.slice(3).trim())
    .filter(Boolean);

  // Also check committed branch diff so committed code changes cannot bypass tier: trivial in CI
  const branchRef = spawnCrossPlatform("git", ["rev-parse", "--verify", "origin/main"], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 5_000,
  });
  const diffRange =
    !branchRef.error && branchRef.status === 0 ? "origin/main...HEAD" : null;
  if (diffRange) {
    const diffRes = spawnCrossPlatform("git", ["diff", "--name-only", "--no-renames", diffRange], {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: 10_000,
    });
    if (!diffRes.error && diffRes.status === 0) {
      for (const line of (diffRes.stdout || "").split(/\r?\n/)) {
        const trimmed = line.trim();
        if (trimmed) files.push(trimmed);
      }
    }
  } else {
    const headDiffRes = spawnCrossPlatform("git", ["diff", "--name-only", "--no-renames", "HEAD~1", "HEAD"], {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: 10_000,
    });
    if (!headDiffRes.error && headDiffRes.status === 0) {
      for (const line of (headDiffRes.stdout || "").split(/\r?\n/)) {
        const trimmed = line.trim();
        if (trimmed) files.push(trimmed);
      }
    }
  }

  return { inRepo: true, files: [...new Set(files)] };
}

function runVerifyCmdCheck(command: string, projectRoot: string): GateCheckResult {
  const parsed = tokenizeVerifyCommand(command);
  if (!parsed) {
    return {
      name: "verify-cmd",
      passed: false,
      detail: "Unsafe or empty --verify-cmd (shell metacharacters like &, |, ;, >, <, $, quotes are rejected)",
    };
  }
  const res = spawnCrossPlatform(parsed.bin, parsed.args, {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 120_000,
  });
  if (res.error) {
    return { name: "verify-cmd", passed: false, detail: `Failed to execute '${parsed.bin}': ${res.error.message}` };
  }
  if (res.status !== 0) {
    const excerpt = sanitizeStderrExcerpt(`${res.stderr || ""}\n${res.stdout || ""}`, 160);
    return {
      name: "verify-cmd",
      passed: false,
      detail: excerpt
        ? `'${command}' exited with code ${res.status ?? 1} (${excerpt})`
        : `'${command}' exited with code ${res.status ?? 1}`,
    };
  }
  return { name: "verify-cmd", passed: true, detail: `'${command}' exited with code 0` };
}

function readIfExists(filePath: string): string | null {
  if (!existsSync(filePath)) return null;
  return readFileSync(filePath, "utf8");
}

function normalizeSession(raw: string): string {
  return raw.replace(/[`*]/g, "").trim().toLowerCase();
}

function findProjectRoot(startDir: string): string {
  let current = path.resolve(startDir);
  for (let depth = 0; depth < 6; depth += 1) {
    if (
      existsSync(path.join(current, "package.json")) ||
      existsSync(path.join(current, ".spec-factory")) ||
      existsSync(path.join(current, ".git"))
    ) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.resolve(startDir);
}

function findPlaceholdersInText(text: string): string[] {
  const hits: string[] = [];
  for (const p of PLACEHOLDER_PATTERNS) {
    if (p.regex.test(text)) hits.push(p.label);
  }
  return hits;
}

interface NpmAuditSummary {
  metadata?: {
    vulnerabilities?: {
      high?: number;
      critical?: number;
      moderate?: number;
      low?: number;
    };
  };
}

function runNpmAuditCheck(projectRoot: string): GateCheckResult {
  const lockPath = path.join(projectRoot, "package-lock.json");
  if (!existsSync(lockPath)) {
    return { name: "npm-audit", passed: true, detail: "Skipped (no package-lock.json in project root)" };
  }

  const proc = spawnCrossPlatform("npm", ["audit", "--omit=dev", "--json"], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 30_000,
  });

  if (proc.error) {
    return { name: "npm-audit", passed: false, detail: `Failed to execute npm audit: ${proc.error.message}` };
  }

  try {
    const parsed = JSON.parse(proc.stdout || "{}") as NpmAuditSummary;
    const vulns = parsed.metadata?.vulnerabilities;
    const high = vulns?.high ?? 0;
    const critical = vulns?.critical ?? 0;
    if (high > 0 || critical > 0) {
      return {
        name: "npm-audit",
        passed: false,
        detail: `Found ${critical} critical and ${high} high runtime vulnerability(ies) (run 'npm audit --omit=dev')`,
      };
    }
    return { name: "npm-audit", passed: true, detail: "0 high/critical runtime vulnerabilities" };
  } catch {
    return {
      name: "npm-audit",
      passed: false,
      detail: "Unable to parse JSON output from 'npm audit --omit=dev --json'",
    };
  }
}

interface OsvScanOutput {
  results?: Array<{
    packages?: Array<{
      vulnerabilities?: Array<{ id?: string }>;
    }>;
  }>;
}

function sanitizeStderrExcerpt(raw: string, maxLen = 200): string {
  const cleaned = raw
    .slice(0, maxLen * 4)
    .replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, " ")
    .replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen)}...` : cleaned;
}

export function formatOsvParseFailureDetail(stderr: string): string {
  const excerpt = sanitizeStderrExcerpt(stderr);
  return excerpt
    ? `Unable to parse JSON output from 'osv-scanner scan source --format=json' (stderr: ${excerpt})`
    : "Unable to parse JSON output from 'osv-scanner scan source --format=json'";
}

export function runDotnetVulnCheck(projectRoot: string): GateCheckResult {
  const info = inspectDotnetProjects(projectRoot);
  if (info.style === "legacy-framework") {
    return {
      name: "dotnet-vuln",
      passed: true,
      detail: `Skipped (legacy .NET Framework: ${info.legacyProjects.join(", ")} — dotnet CLI requires SDK-style .csproj; scan via Visual Studio/MSBuild/NuGet or osv-scanner)`,
    };
  }

  const scan = runDotnetVulnScan(projectRoot);
  if (scan.kind === "skipped") {
    return { name: "dotnet-vuln", passed: true, detail: `Skipped (${scan.detail})` };
  }
  if (scan.kind === "error") {
    if (scan.message) {
      const excerpt = sanitizeStderrExcerpt(scan.stderr, 400);
      return {
        name: "dotnet-vuln",
        passed: false,
        detail: excerpt
          ? `${sanitizeStderrExcerpt(scan.message, 400)} (stderr: ${excerpt})`
          : sanitizeStderrExcerpt(scan.message, 400),
      };
    }
    const excerpt = sanitizeStderrExcerpt(`${scan.stderr}\n${scan.stdout}`, 400);
    if (scan.status !== 0) {
      return {
        name: "dotnet-vuln",
        passed: false,
        detail: excerpt
          ? `dotnet list package failed (exit ${scan.status ?? "unknown"}): ${excerpt}`
          : `dotnet list package failed (exit ${scan.status ?? "unknown"})`,
      };
    }
    return {
      name: "dotnet-vuln",
      passed: false,
      detail: excerpt
        ? `Unable to parse JSON from 'dotnet list package --vulnerable --format json' (output: ${excerpt})`
        : "Unable to parse JSON from 'dotnet list package --vulnerable --format json'",
    };
  }

  const { summary } = scan;
  if (summary.critical > 0 || summary.high > 0 || summary.unknown > 0) {
    return {
      name: "dotnet-vuln",
      passed: false,
      detail: `Found ${summary.critical} critical, ${summary.high} high, and ${summary.unknown} unknown-severity NuGet vulnerability(ies) (run 'dotnet list package --vulnerable --include-transitive')`,
    };
  }
  return {
    name: "dotnet-vuln",
    passed: true,
    detail: `0 high/critical NuGet vulnerabilities (${summary.total} total)`,
  };
}

function runOsvScannerCheck(projectRoot: string): GateCheckResult {
  const proc = spawnCrossPlatform(
    "osv-scanner",
    ["scan", "source", "--format=json", "--allow-no-lockfiles", "-r", projectRoot],
    {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: 30_000,
    },
  );

  if (proc.error) {
    const code = (proc.error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return { name: "osv-scanner", passed: true, detail: "Skipped (osv-scanner not installed on PATH)" };
    }
    return { name: "osv-scanner", passed: false, detail: `Failed to execute osv-scanner: ${proc.error.message}` };
  }

  try {
    const parsed = JSON.parse(proc.stdout || "{}") as OsvScanOutput;
    let vulnCount = 0;
    for (const res of parsed.results ?? []) {
      for (const pkg of res.packages ?? []) {
        vulnCount += pkg.vulnerabilities?.length ?? 0;
      }
    }
    if (vulnCount > 0) {
      return {
        name: "osv-scanner",
        passed: false,
        detail: `Found ${vulnCount} known vulnerability(ies) across lockfiles (run 'osv-scanner scan source -r .')`,
      };
    }
    return { name: "osv-scanner", passed: true, detail: "0 known vulnerabilities (multi-ecosystem OSV)" };
  } catch {
    if (proc.status === 0 || proc.status === 128) {
      return { name: "osv-scanner", passed: true, detail: "0 known vulnerabilities (no supported lockfiles)" };
    }
    return {
      name: "osv-scanner",
      passed: false,
      detail: formatOsvParseFailureDetail(proc.stderr || ""),
    };
  }
}

export function evaluateGate(
  rawTargetDir: string,
  options: {
    audit?: boolean;
    projectRoot?: string;
    tier?: ChangeTier;
    strictTrace?: boolean;
    verifyCmd?: string;
    changedFiles?: string[];
  } = {},
): GateEvaluation {
  const targetDir = path.resolve(rawTargetDir);
  const projectRoot = path.resolve(options.projectRoot ?? findProjectRoot(targetDir));
  const shouldAudit = options.audit ?? true;

  const checks: GateCheckResult[] = [];
  const failures: string[] = [];

  const pushCheck = (name: string, passed: boolean, detail: string) => {
    checks.push({ name, passed, detail });
    if (!passed) failures.push(`${name}: ${detail}`);
  };

  if (!existsSync(targetDir) || !statSync(targetDir).isDirectory()) {
    pushCheck("target-directory", false, `Directory not found: ${targetDir}`);
    return { ok: false, tier: options.tier ?? "standard", targetDir, checks, failures, disclaimer: GATE_DISCLAIMER };
  }

  // 1. spec.md or delta-spec.md + contract completeness
  const specRaw = readIfExists(path.join(targetDir, "spec.md"));
  const deltaRaw = readIfExists(path.join(targetDir, "delta-spec.md"));
  const tier: ChangeTier =
    options.tier ?? parseTierFromFrontmatter(deltaRaw) ?? parseTierFromFrontmatter(specRaw) ?? "standard";
  const hasSpecArtifact = specRaw !== null || deltaRaw !== null;
  pushCheck(
    "spec-artifact",
    hasSpecArtifact,
    hasSpecArtifact ? "Found spec.md or delta-spec.md" : "Missing both spec.md and delta-spec.md",
  );

  // Fast path for tier: trivial (docs/typo changes only — anti-downgrade guard enforced)
  if (tier === "trivial") {
    const handoffRaw = readIfExists(path.join(targetDir, "handoff.md"));
    pushCheck(
      "handoff.md",
      handoffRaw !== null,
      handoffRaw !== null ? "Found handoff.md" : "Missing required artifact handoff.md",
    );

    const placeholderHits: string[] = [];
    for (const item of [
      { label: "spec.md", content: specRaw },
      { label: "delta-spec.md", content: deltaRaw },
      { label: "handoff.md", content: handoffRaw },
    ]) {
      if (item.content === null) continue;
      const hits = findPlaceholdersInText(item.content);
      if (hits.length > 0) placeholderHits.push(`${item.label} (${hits.join(", ")})`);
    }
    pushCheck(
      "no-placeholders",
      placeholderHits.length === 0,
      placeholderHits.length === 0
        ? "No unfilled template placeholders found"
        : `Unfilled placeholders in: ${placeholderHits.join("; ")}`,
    );

    if (options.changedFiles !== undefined) {
      const unsafe = collectUnsafeTrivialFiles(options.changedFiles);
      pushCheck(
        "tier-safety",
        unsafe.length === 0,
        unsafe.length === 0
          ? "Only safe docs/asset files changed for tier 'trivial'"
          : `Cannot use tier 'trivial' with non-doc/sensitive file(s): ${unsafe.join(", ")} (use 'standard' or 'critical')`,
      );
    } else {
      const gitState = getGitChangedFiles(projectRoot);
      if (!gitState.inRepo) {
        pushCheck("tier-safety", true, "Skipped diff check (not a git repository)");
      } else {
        const unsafe = collectUnsafeTrivialFiles(gitState.files);
        pushCheck(
          "tier-safety",
          unsafe.length === 0,
          unsafe.length === 0
            ? "Only safe docs/asset files changed for tier 'trivial'"
            : `Cannot use tier 'trivial' with non-doc/sensitive file(s): ${unsafe.join(", ")} (use 'standard' or 'critical')`,
        );
      }
    }

    if (options.verifyCmd !== undefined) {
      const verifyResult = runVerifyCmdCheck(options.verifyCmd, projectRoot);
      pushCheck(verifyResult.name, verifyResult.passed, verifyResult.detail);
    }

    if (shouldAudit) {
      const auditResult = runNpmAuditCheck(projectRoot);
      pushCheck(auditResult.name, auditResult.passed, auditResult.detail);
      const osvResult = runOsvScannerCheck(projectRoot);
      pushCheck(osvResult.name, osvResult.passed, osvResult.detail);
      if (detectDotnetProject(projectRoot)) {
        const dotnetResult = runDotnetVulnCheck(projectRoot);
        pushCheck(dotnetResult.name, dotnetResult.passed, dotnetResult.detail);
      }
    }

    return {
      ok: failures.length === 0,
      tier,
      targetDir,
      checks,
      failures,
      disclaimer: GATE_DISCLAIMER,
    };
  }

  if (specRaw !== null) {
    const hasFr = REQUIREMENT_ID_REGEX.test(specRaw);
    const hasNonGoals = NON_GOALS_REGEX.test(specRaw);
    pushCheck(
      "spec-contract",
      hasFr && hasNonGoals,
      hasFr && hasNonGoals
        ? "spec.md includes FR-xxx requirement(s) and Non-Goals section"
        : `spec.md missing ${[!hasFr ? "FR-xxx requirement(s)" : "", !hasNonGoals ? "## Non-Goals section" : ""].filter(Boolean).join(" and ")}`,
    );
  } else if (deltaRaw !== null) {
    const hasDeltaSections = DELTA_SECTION_REGEX.test(deltaRaw);
    const hasSkipSpecs = parseSkipSpecsFromFrontmatter(deltaRaw);
    pushCheck(
      "spec-contract",
      hasDeltaSections || hasSkipSpecs,
      hasDeltaSections || hasSkipSpecs
        ? hasSkipSpecs
          ? "delta-spec.md sets skip_specs: true"
          : "delta-spec.md includes ADDED/MODIFIED/REMOVED section(s)"
        : "delta-spec.md must include ADDED/MODIFIED/REMOVED Requirements or set skip_specs: true",
    );
  }

  // 2. plan.md, tasks.md, handoff.md
  for (const filename of ["plan.md", "tasks.md", "handoff.md"] as const) {
    const exists = existsSync(path.join(targetDir, filename));
    pushCheck(filename, exists, exists ? `Found ${filename}` : `Missing required artifact ${filename}`);
  }

  // 3. qa-report.md verdict & independent reviewer session
  const qaRaw = readIfExists(path.join(targetDir, "qa-report.md"));
  if (qaRaw === null) {
    pushCheck("qa-report.md", false, "Missing required artifact qa-report.md");
  } else {
    const hasPass = VERDICT_PASS_REGEX.test(qaRaw);
    pushCheck(
      "qa-verdict",
      hasPass,
      hasPass ? "qa-report.md verdict is PASS" : "qa-report.md must contain explicit Verdict: PASS",
    );

    const reviewerMatch = REVIEWER_SESSION_REGEX.exec(qaRaw);
    const reviewerSession = reviewerMatch?.[1] ? normalizeSession(reviewerMatch[1]) : "";
    const invalidPlaceholder =
      reviewerSession === "" ||
      reviewerSession.includes("must differ") ||
      reviewerSession === "same" ||
      reviewerSession === "builder" ||
      reviewerSession.startsWith("<");

    const handoffRaw = readIfExists(path.join(targetDir, "handoff.md")) ?? "";
    const builderSessionMatch = BUILDER_SESSION_REGEX.exec(handoffRaw);
    const builderSession = builderSessionMatch?.[1] ? normalizeSession(builderSessionMatch[1]) : "";
    const fromMatch = BUILDER_FROM_REGEX.exec(handoffRaw);
    const fromSession = fromMatch?.[1] ? normalizeSession(fromMatch[1]) : "";
    const matchesBuilder =
      (builderSession !== "" && reviewerSession === builderSession) ||
      (fromSession !== "" && reviewerSession === fromSession);

    const independent = !invalidPlaceholder && !matchesBuilder;
    pushCheck(
      "qa-independence",
      independent,
      independent
        ? `Independent Reviewer Session recorded (${reviewerSession})`
        : "qa-report.md must record a distinct, non-placeholder Reviewer Session (Author != Reviewer)",
    );
  }

  // 4. security-checklist.md verdict & zero [!] blockers
  const secRaw = readIfExists(path.join(targetDir, "security-checklist.md"));
  if (secRaw === null) {
    pushCheck("security-checklist.md", false, "Missing required artifact security-checklist.md");
  } else {
    const hasApproved = VERDICT_APPROVED_REGEX.test(secRaw);
    pushCheck(
      "security-verdict",
      hasApproved,
      hasApproved
        ? "security-checklist.md verdict is APPROVED"
        : "security-checklist.md must contain explicit Verdict: APPROVED",
    );

    const hasBlocker = BLOCKING_MARKER_REGEX.test(secRaw);
    const hasUnchecked = UNCHECKED_ITEM_REGEX.test(secRaw);
    pushCheck(
      "security-blockers",
      !hasBlocker && !hasUnchecked,
      hasBlocker
        ? "security-checklist.md contains unresolved [!] blocking finding(s)"
        : hasUnchecked
          ? "security-checklist.md contains unchecked [ ] checklist item(s)"
          : "No [!] blocking or unchecked [ ] security items present",
    );
  }

  // 4b. Optional UX specification checks (only when ux-spec.md exists — zero overhead for backend/CLI repos)
  const uxRaw = readIfExists(path.join(targetDir, "ux-spec.md"));
  if (uxRaw !== null) {
    const requiredStates = ["loading", "empty", "error", "success"] as const;
    const missingStates = requiredStates.filter((state) => !new RegExp(`\\b${state}\\b`, "i").test(uxRaw));
    pushCheck(
      "ux-states",
      missingStates.length === 0,
      missingStates.length === 0
        ? "ux-spec.md covers loading, empty, error, and success states"
        : `ux-spec.md missing UI state(s): ${missingStates.join(", ")}`,
    );

    const hasUncheckedA11y = UNCHECKED_ITEM_REGEX.test(uxRaw);
    pushCheck(
      "ux-a11y",
      !hasUncheckedA11y,
      hasUncheckedA11y
        ? "ux-spec.md contains unchecked [ ] accessibility checklist item(s)"
        : "No unchecked [ ] accessibility items in ux-spec.md",
    );
  }

  // 5. Unfilled template placeholder scan across checked artifacts + root constitution.md
  const placeholderFindings: string[] = [];
  const filesToScan: Array<{ label: string; content: string | null }> = [
    { label: "spec.md", content: specRaw },
    { label: "delta-spec.md", content: deltaRaw },
    { label: "ux-spec.md", content: uxRaw },
    { label: "plan.md", content: readIfExists(path.join(targetDir, "plan.md")) },
    { label: "tasks.md", content: readIfExists(path.join(targetDir, "tasks.md")) },
    { label: "handoff.md", content: readIfExists(path.join(targetDir, "handoff.md")) },
    { label: "qa-report.md", content: qaRaw },
    { label: "security-checklist.md", content: secRaw },
    {
      label: ".spec-factory/constitution.md",
      content: readIfExists(path.join(projectRoot, ".spec-factory", "constitution.md")),
    },
  ];

  for (const item of filesToScan) {
    if (item.content === null) continue;
    const hits = findPlaceholdersInText(item.content);
    if (hits.length > 0) {
      placeholderFindings.push(`${item.label} (${hits.join(", ")})`);
    }
  }

  pushCheck(
    "no-placeholders",
    placeholderFindings.length === 0,
    placeholderFindings.length === 0
      ? "No unfilled template placeholders found"
      : `Unfilled placeholders in: ${placeholderFindings.join("; ")}`,
  );

  // 5b. Requirement traceability & critical-tier QA evidence
  const skipSpecsActive = parseSkipSpecsFromFrontmatter(deltaRaw);
  const requireTrace = Boolean(options.strictTrace || tier === "critical");
  if (requireTrace && qaRaw !== null) {
    const reqIds = extractRequirementIds(specRaw ?? deltaRaw);
    if (reqIds.length > 0) {
      const missingIds = reqIds.filter((id) => !new RegExp(`\\b${id}\\b`).test(qaRaw));
      pushCheck(
        "traceability",
        missingIds.length === 0,
        missingIds.length === 0
          ? `All ${reqIds.length} FR-xxx requirement(s) referenced in qa-report.md`
          : `qa-report.md missing evidence reference for: ${missingIds.join(", ")}`,
      );
    } else if (tier === "critical" && !skipSpecsActive) {
      pushCheck(
        "traceability",
        false,
        "Critical tier requires at least one FR-xxx requirement mapped to evidence in qa-report.md",
      );
    }
  }

  if (tier === "critical" && qaRaw !== null) {
    const hasEvidence = QA_EVIDENCE_REGEX.test(qaRaw);
    pushCheck(
      "qa-evidence",
      hasEvidence,
      hasEvidence
        ? "qa-report.md includes verification evidence"
        : "Critical tier requires verification evidence (table or test/exit-code output) in qa-report.md",
    );
  }

  // 5c. Explicit caller-supplied --verify-cmd (never read from markdown)
  if (options.verifyCmd !== undefined) {
    const verifyResult = runVerifyCmdCheck(options.verifyCmd, projectRoot);
    pushCheck(verifyResult.name, verifyResult.passed, verifyResult.detail);
  }

  // 6. Live runtime dependency audits (OWASP A03:2025 — npm + multi-ecosystem OSV + native .NET NuGet)
  if (shouldAudit) {
    const auditResult = runNpmAuditCheck(projectRoot);
    pushCheck(auditResult.name, auditResult.passed, auditResult.detail);
    const osvResult = runOsvScannerCheck(projectRoot);
    pushCheck(osvResult.name, osvResult.passed, osvResult.detail);
    if (detectDotnetProject(projectRoot)) {
      const dotnetResult = runDotnetVulnCheck(projectRoot);
      pushCheck(dotnetResult.name, dotnetResult.passed, dotnetResult.detail);
    }
  }

  return {
    ok: failures.length === 0,
    tier,
    targetDir,
    checks,
    failures,
    disclaimer: GATE_DISCLAIMER,
  };
}

export function runCheckGate(options: CheckGateOptions): number {
  const tier = options.tier !== undefined ? parseChangeTier(options.tier) : undefined;
  const result = evaluateGate(options.targetDir, {
    ...(options.audit !== undefined ? { audit: options.audit } : {}),
    ...(options.projectRoot !== undefined ? { projectRoot: options.projectRoot } : {}),
    ...(tier !== undefined ? { tier } : {}),
    ...(options.strictTrace !== undefined ? { strictTrace: options.strictTrace } : {}),
    ...(options.verifyCmd !== undefined ? { verifyCmd: options.verifyCmd } : {}),
    ...(options.changedFiles !== undefined ? { changedFiles: options.changedFiles } : {}),
  });

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ command: "check-gate", ...result }, null, 2)}\n`);
  } else if (result.ok) {
    process.stdout.write(
      `Gate PASSED [${result.tier}] for ${result.targetDir} (${result.checks.length} checks)\n`,
    );
    for (const check of result.checks) {
      process.stdout.write(`  [OK] ${check.name}: ${check.detail}\n`);
    }
    process.stdout.write(`Note: ${result.disclaimer}\n`);
  } else {
    process.stderr.write(`Gate FAILED [${result.tier}] for ${result.targetDir}\n`);
    for (const check of result.checks) {
      const icon = check.passed ? "OK" : "FAIL";
      process.stderr.write(`  [${icon}] ${check.name}: ${check.detail}\n`);
    }
  }

  return result.ok ? 0 : 1;
}
