#!/usr/bin/env node
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { runArchive } from "./commands/archive.js";
import { runBootstrapInteractive } from "./commands/bootstrap.js";
import { runCheckGate } from "./commands/check-gate.js";
import { runDelegate } from "./commands/delegate.js";
import { runDoctor } from "./commands/doctor.js";
import { runEngineAction } from "./commands/engine.js";
import { runInit } from "./commands/init.js";
import { runNewChange } from "./commands/new-change.js";
import { runSync } from "./commands/sync.js";
import { runUx } from "./commands/ux.js";
import { runV2Init, runV2List, runV2New, runV2Verify } from "./commands/v2.js";
import { runValidate } from "./commands/validate.js";

function readPackageVersion(): string {
  try {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const pkgPath = path.resolve(dir, "..", "..", "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { version?: string };
    return pkg.version ?? "0.1.0";
  } catch {
    return "0.1.0";
  }
}

const version = readPackageVersion();
const program = new Command();

program
  .name("spec-factory")
  .description("Hybrid (greenfield + brownfield), security-first multi-agent AI software factory CLI")
  .version(version)
  .enablePositionalOptions();

program
  .command("init")
  .description("Initialize spec-factory roles, workflows, templates, and tool adapters")
  .option("--tools <list>", "Comma-separated tools (claude,opencode,codex,cursor,orca) or 'all'", "all")
  .option("--mode <mode>", "Workflow mode: hybrid, greenfield, or brownfield", "hybrid")
  .option("--with-hooks", "Scaffold .pre-commit-config.yaml, safe .gitleaks.toml, and .semgrepignore", false)
  .option("--dry-run", "Preview changes without writing files", false)
  .option("--force", "Overwrite conflicting files", false)
  .option("--json", "Output JSON result", false)
  .action((opts: { tools: string; mode: string; withHooks: boolean; dryRun: boolean; force: boolean; json: boolean }) => {
    try {
      const code = runInit({ ...opts, toolVersion: version });
      process.exitCode = code;
    } catch (err) {
      process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    }
  });

program
  .command("sync")
  .description("Regenerate tool adapters from core/ using SHA-256 fingerprint safety")
  .option("--dry-run", "Preview changes without writing files", false)
  .option("--force", "Overwrite locally modified files", false)
  .option("--json", "Output JSON result", false)
  .action((opts: { dryRun: boolean; force: boolean; json: boolean }) => {
    try {
      const code = runSync({ ...opts, toolVersion: version });
      process.exitCode = code;
    } catch (err) {
      process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    }
  });

program
  .command("validate")
  .description("Validate core/ role/workflow schemas and check local adapter drift")
  .option("--core-dir <path>", "Path to core/ directory to validate")
  .option("--json", "Output JSON result", false)
  .action((opts: { coreDir?: string; json: boolean }) => {
    try {
      const code = runValidate(
        opts.coreDir
          ? { coreDir: opts.coreDir, json: opts.json }
          : { json: opts.json },
      );
      process.exitCode = code;
    } catch (err) {
      process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    }
  });

program
  .command("doctor")
  .description("Inspect local environment and installed AI/security tools")
  .option("--profile <profile>", "Check profile: core (node+git), security (+scanners), or full (default)", "full")
  .option("--json", "Output JSON result", false)
  .action((opts: { profile: string; json: boolean }) => {
    try {
      const code = runDoctor({ profile: opts.profile, json: opts.json });
      process.exitCode = code;
    } catch (err) {
      process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    }
  });

program
  .command("bootstrap")
  .description("Check optional SDD engines/scanners and interactively offer to install missing ones ([y/N] in TTY)")
  .option("--all", "Also check/offer optional security scanners (gitleaks, osv-scanner, trivy, etc.)", false)
  .option("--apply", "Execute official install commands for all missing tools without prompting", false)
  .option("--no-prompt", "Disable interactive [y/N] confirmation prompts", false)
  .option("--json", "Output JSON result", false)
  .action(async (opts: { all: boolean; apply: boolean; prompt: boolean; json: boolean }) => {
    const code = await runBootstrapInteractive({
      all: opts.all,
      apply: opts.apply,
      noPrompt: !opts.prompt,
      json: opts.json,
    });
    process.exitCode = code;
  });

program
  .command("delegate")
  .description("Delegate directly to an installed upstream engine (specify, openspec, bmad-method)")
  .argument("<engine>", "Engine id: specify, openspec, or bmad-method")
  .argument("[args...]", "Arguments forwarded directly to the upstream CLI")
  .passThroughOptions()
  .allowUnknownOption(true)
  .action((engine: string, args: string[] = []) => {
    const code = runDelegate({ engine, args });
    process.exitCode = code;
  });

program
  .command("check-gate")
  .description("Mechanically verify contracts, tier safety, independent QA PASS, OWASP APPROVED, traceability, placeholders, npm audit, and osv-scanner")
  .argument("<path>", "Path to spec or change directory (e.g. changes/my-change)")
  .option("--tier <tier>", "Override risk tier: trivial, standard, or critical")
  .option("--strict-trace", "Require every FR-xxx requirement to appear in qa-report.md", false)
  .option("--verify-cmd <cmd>", "Run an explicit verification command with shell: false (e.g. \"npm test\")")
  .option("--no-audit", "Skip live 'npm audit --omit=dev' and 'osv-scanner' checks")
  .option("--json", "Output JSON result", false)
  .action((targetDir: string, opts: { tier?: string; strictTrace: boolean; verifyCmd?: string; audit: boolean; json: boolean }) => {
    try {
      const code = runCheckGate({
        targetDir,
        ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
        strictTrace: opts.strictTrace,
        ...(opts.verifyCmd !== undefined ? { verifyCmd: opts.verifyCmd } : {}),
        audit: opts.audit,
        json: opts.json,
      });
      process.exitCode = code;
    } catch (err) {
      process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    }
  });

program
  .command("new-change")
  .description("Scaffold a brownfield change directory under changes/<slug>/")
  .argument("<slug>", "Change identifier (lowercase letters, digits, hyphens)")
  .option("--tier <tier>", "Risk tier: trivial (2-file docs fast lane), standard (default), or critical", "standard")
  .option("--skip-specs", "Mark delta-spec.md with skip_specs: true for pure refactors/docs", false)
  .option("--with-ux", "Also scaffold changes/<slug>/ux-spec.md (UI states + WCAG 2.2 AA checklist)", false)
  .option("--dry-run", "Preview files without writing", false)
  .option("--force", "Overwrite existing files in changes/<slug>/", false)
  .option("--json", "Output JSON result", false)
  .action(
    (
      slug: string,
      opts: { tier: string; skipSpecs: boolean; withUx: boolean; dryRun: boolean; force: boolean; json: boolean },
    ) => {
      try {
        const code = runNewChange({ slug, ...opts });
        process.exitCode = code;
      } catch (err) {
        process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
        process.exitCode = 1;
      }
    },
  );

program
  .command("ux")
  .description("Create or import changes/<slug>/ux-spec.md (template or _bmad-output/ artifact)")
  .argument("<slug>", "Change identifier under changes/<slug>/")
  .option("--import <path>", "Import a workspace-local UX markdown file")
  .option("--from-bmad", "Import the first detected UX markdown artifact under _bmad-output/", false)
  .option("--dry-run", "Preview without writing files", false)
  .option("--force", "Overwrite an existing ux-spec.md", false)
  .option("--json", "Output JSON result", false)
  .action(
    (
      slug: string,
      opts: { import?: string; fromBmad: boolean; dryRun: boolean; force: boolean; json: boolean },
    ) => {
      try {
        const code = runUx({
          slug,
          ...(opts.import !== undefined ? { importPath: opts.import } : {}),
          fromBmad: opts.fromBmad,
          dryRun: opts.dryRun,
          force: opts.force,
          json: opts.json,
        });
        process.exitCode = code;
      } catch (err) {
        process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
        process.exitCode = 1;
      }
    },
  );

program
  .command("archive")
  .description("Gate-checked archive: merges delta-spec into specs/<slug>.md and moves change to changes/archive/ (or delegates to openspec archive)")
  .argument("<slug>", "Change identifier under changes/<slug>/")
  .option("--no-audit", "Skip live 'npm audit --omit=dev' and 'osv-scanner' checks inside check-gate")
  .option("--dry-run", "Preview archive operations without modifying disk", false)
  .option("--force", "Overwrite existing living spec or archive destination", false)
  .option("--json", "Output JSON result", false)
  .action(
    (slug: string, opts: { audit: boolean; dryRun: boolean; force: boolean; json: boolean }) => {
      try {
        const code = runArchive({ slug, ...opts });
        process.exitCode = code;
      } catch (err) {
        process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
        process.exitCode = 1;
      }
    },
  );

const engineCmd = program
  .command("engine")
  .description("Run allowlisted, verified actions on upstream SDD engines");

engineCmd
  .command("run")
  .description("Run an allowlisted action on openspec or specify (bmad-method uses delegate)")
  .argument("<engine>", "Engine id: specify, openspec, or bmad-method")
  .argument("<action>", "Allowlisted action name (e.g. status, validate, archive, workflow, check)")
  .argument("[args...]", "Arguments forwarded directly to the upstream CLI")
  .passThroughOptions()
  .allowUnknownOption(true)
  .action((engine: string, action: string, args: string[] = []) => {
    const code = runEngineAction({ engine, action, args });
    process.exitCode = code;
  });

const v2Cmd = program
  .command("v2")
  .description("Experimental minimal adoption pilot (init --local, 1-file new, executable verify)");

v2Cmd
  .command("init")
  .description("Create 1 concise guide file + .specs/ (use --local for untracked git exclude)")
  .option("--tool <tool>", "Target guide file: agents, claude, or cursor", "agents")
  .option("--local", "Add untracked paths to .git/info/exclude (refuses tracked files without --force)", false)
  .option("--force", "Overwrite tracked guide file or existing managed block", false)
  .option("--dry-run", "Preview without writing files", false)
  .option("--json", "Output JSON result", false)
  .action((opts: { tool: string; local: boolean; force: boolean; dryRun: boolean; json: boolean }) => {
    try {
      process.exitCode = runV2Init(opts);
    } catch (err) {
      process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    }
  });

v2Cmd
  .command("new")
  .description("Create a single-file spec at .specs/<slug>.md")
  .argument("<slug>", "Lowercase change slug (letters, digits, hyphens)")
  .option("--trivial", "Create a compact docs/assets-only spec", false)
  .option("--dry-run", "Preview without writing", false)
  .option("--force", "Overwrite existing .specs/<slug>.md", false)
  .option("--json", "Output JSON result", false)
  .action((slug: string, opts: { trivial: boolean; dryRun: boolean; force: boolean; json: boolean }) => {
    try {
      process.exitCode = runV2New({ slug, ...opts });
    } catch (err) {
      process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    }
  });

v2Cmd
  .command("verify")
  .description("Verify real git diff, auto-detected/explicit test execution, and native stack scans")
  .argument("[slug]", "Optional .specs/<slug>.md name")
  .option("--cmd <cmd>", "Verification command executed with shell: false (supports quoted args)")
  .option("--save-cmd", "Save --cmd locally in this worktree git-dir (never committed)", false)
  .option("--no-auto-cmd", "Disable auto-detection of 'npm test' / SDK 'dotnet test'")
  .option("--scope <scope>", "Diff scope: working (default), staged, or branch")
  .option("--base <ref>", "Base git ref when using --scope branch (no silent HEAD~1 fallback)")
  .option("--allow-unverified", "Allow exit 0 when test files changed without running a command", false)
  .option("--strict", "Deprecated alias (strict verification is now enabled by default)", false)
  .option("--no-audit", "Skip native dependency scans (npm audit / dotnet-vuln)")
  .option("--audit-baseline <path>", "JSON baseline of known CVE/GHSA IDs for OSV scanning (fail only on new CVEs)")
  .option("--pr-summary", "Output Markdown PR summary", false)
  .option("--json", "Output JSON result", false)
  .action(
    (
      slug: string | undefined,
      opts: {
        cmd?: string;
        saveCmd: boolean;
        autoCmd: boolean;
        scope?: string;
        base?: string;
        allowUnverified: boolean;
        strict: boolean;
        audit: boolean;
        auditBaseline?: string;
        prSummary: boolean;
        json: boolean;
      },
    ) => {
      try {
        process.exitCode = runV2Verify({
          ...(slug !== undefined ? { slug } : {}),
          ...(opts.cmd !== undefined ? { cmd: opts.cmd } : {}),
          saveCmd: opts.saveCmd,
          autoCmd: opts.autoCmd,
          ...(opts.scope !== undefined ? { scope: opts.scope } : {}),
          ...(opts.base !== undefined ? { base: opts.base } : {}),
          allowUnverified: opts.allowUnverified && !opts.strict,
          strict: opts.strict,
          audit: opts.audit,
          ...(opts.auditBaseline !== undefined ? { auditBaseline: opts.auditBaseline } : {}),
          prSummary: opts.prSummary,
          json: opts.json,
        });
      } catch (err) {
        process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
        process.exitCode = 1;
      }
    },
  );

v2Cmd
  .command("list")
  .description("List open .specs/*.md files and their last recorded verify status")
  .option("--json", "Output JSON result", false)
  .action((opts: { json: boolean }) => {
    try {
      process.exitCode = runV2List(opts);
    } catch (err) {
      process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    }
  });

program.parse(process.argv);
