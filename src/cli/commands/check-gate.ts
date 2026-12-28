import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { spawnCrossPlatform } from "../../core/platform.js";

export interface GateCheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

export interface GateEvaluation {
  ok: boolean;
  targetDir: string;
  checks: GateCheckResult[];
  failures: string[];
}

export interface CheckGateOptions {
  targetDir: string;
  json?: boolean;
  audit?: boolean;
  projectRoot?: string;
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
const NON_GOALS_REGEX = /^##\s+(?:Non-Goals|Out of Scope)\b/im;
const DELTA_SECTION_REGEX = /^##\s+(?:ADDED|MODIFIED|REMOVED)\s+Requirements\b/im;
const SKIP_SPECS_REGEX = /^skip_specs:\s*true\b/im;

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
  options: { audit?: boolean; projectRoot?: string } = {},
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
    return { ok: false, targetDir, checks, failures };
  }

  // 1. spec.md or delta-spec.md + contract completeness
  const specRaw = readIfExists(path.join(targetDir, "spec.md"));
  const deltaRaw = readIfExists(path.join(targetDir, "delta-spec.md"));
  const hasSpecArtifact = specRaw !== null || deltaRaw !== null;
  pushCheck(
    "spec-artifact",
    hasSpecArtifact,
    hasSpecArtifact ? "Found spec.md or delta-spec.md" : "Missing both spec.md and delta-spec.md",
  );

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
    const hasSkipSpecs = SKIP_SPECS_REGEX.test(deltaRaw);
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

  // 6. Live runtime dependency audits (OWASP A03:2025 — npm + multi-ecosystem OSV)
  if (shouldAudit) {
    const auditResult = runNpmAuditCheck(projectRoot);
    pushCheck(auditResult.name, auditResult.passed, auditResult.detail);
    const osvResult = runOsvScannerCheck(projectRoot);
    pushCheck(osvResult.name, osvResult.passed, osvResult.detail);
  }

  return {
    ok: failures.length === 0,
    targetDir,
    checks,
    failures,
  };
}

export function runCheckGate(options: CheckGateOptions): number {
  const result = evaluateGate(options.targetDir, {
    ...(options.audit !== undefined ? { audit: options.audit } : {}),
    ...(options.projectRoot !== undefined ? { projectRoot: options.projectRoot } : {}),
  });

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ command: "check-gate", ...result }, null, 2)}\n`);
  } else if (result.ok) {
    process.stdout.write(`Gate PASSED for ${result.targetDir} (${result.checks.length} checks)\n`);
    for (const check of result.checks) {
      process.stdout.write(`  [OK] ${check.name}: ${check.detail}\n`);
    }
  } else {
    process.stderr.write(`Gate FAILED for ${result.targetDir}\n`);
    for (const check of result.checks) {
      const icon = check.passed ? "OK" : "FAIL";
      process.stderr.write(`  [${icon}] ${check.name}: ${check.detail}\n`);
    }
  }

  return result.ok ? 0 : 1;
}
