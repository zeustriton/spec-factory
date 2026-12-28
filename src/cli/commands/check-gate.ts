import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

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
}

const VERDICT_PASS_REGEX = /\*\*Verdict\*\*:\s*`?PASS`?\b|^Verdict:\s*`?PASS`?\b/im;
const VERDICT_APPROVED_REGEX = /\*\*Verdict\*\*:\s*`?APPROVED`?\b|^Verdict:\s*`?APPROVED`?\b/im;
const REVIEWER_SESSION_REGEX = /\*\*Reviewer Session\*\*:\s*(.+)$/im;
const BUILDER_FROM_REGEX = /\*\*From Role\*\*:\s*(.+)$/im;
const BLOCKING_MARKER_REGEX = /^\s*-\s*\[!\]/m;

function readIfExists(filePath: string): string | null {
  if (!existsSync(filePath)) return null;
  return readFileSync(filePath, "utf8");
}

function normalizeSession(raw: string): string {
  return raw.replace(/[`*]/g, "").trim().toLowerCase();
}

export function evaluateGate(rawTargetDir: string): GateEvaluation {
  const targetDir = path.resolve(rawTargetDir);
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

  // 1. spec.md or delta-spec.md
  const hasSpec = existsSync(path.join(targetDir, "spec.md"));
  const hasDelta = existsSync(path.join(targetDir, "delta-spec.md"));
  pushCheck(
    "spec-artifact",
    hasSpec || hasDelta,
    hasSpec || hasDelta ? "Found spec.md or delta-spec.md" : "Missing both spec.md and delta-spec.md",
  );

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
      reviewerSession === "<";

    const handoffRaw = readIfExists(path.join(targetDir, "handoff.md")) ?? "";
    const fromMatch = BUILDER_FROM_REGEX.exec(handoffRaw);
    const fromSession = fromMatch?.[1] ? normalizeSession(fromMatch[1]) : "";
    const matchesBuilder = fromSession !== "" && reviewerSession === fromSession;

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
    pushCheck(
      "security-blockers",
      !hasBlocker,
      !hasBlocker
        ? "No [!] blocking security findings present"
        : "security-checklist.md contains unresolved [!] blocking finding(s)",
    );
  }

  return {
    ok: failures.length === 0,
    targetDir,
    checks,
    failures,
  };
}

export function runCheckGate(options: CheckGateOptions): number {
  const result = evaluateGate(options.targetDir);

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
