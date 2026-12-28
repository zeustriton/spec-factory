import { spawnSync } from "node:child_process";

export interface DoctorCheck {
  name: string;
  available: boolean;
  detail: string;
}

export interface DoctorOptions {
  json?: boolean;
}

function checkCommand(command: string, args: string[] = ["--version"]): { available: boolean; detail: string } {
  const result = spawnSync(command, args, { encoding: "utf8", timeout: 5000 });
  if (result.error || result.status !== 0) {
    return { available: false, detail: "not found on PATH" };
  }
  const firstLine = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim().split(/\r?\n/)[0] ?? "available";
  return { available: true, detail: firstLine.slice(0, 80) };
}

export function runDoctor(options: DoctorOptions = {}): number {
  const nodeMajor = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);
  const checks: DoctorCheck[] = [
    {
      name: "node",
      available: nodeMajor >= 20,
      detail: `v${process.versions.node}${nodeMajor >= 20 ? "" : " (requires >=20)"}`,
    },
    { name: "git", ...checkCommand("git") },
    { name: "claude", ...checkCommand("claude") },
    { name: "opencode", ...checkCommand("opencode") },
    { name: "codex", ...checkCommand("codex") },
    { name: "cursor", ...checkCommand("cursor") },
    { name: "orca", ...checkCommand("orca") },
    { name: "gitleaks", ...checkCommand("gitleaks", ["version"]) },
    { name: "semgrep", ...checkCommand("semgrep") },
    { name: "k6", ...checkCommand("k6", ["version"]) },
  ];

  const nodeOk = nodeMajor >= 20;

  if (options.json) {
    process.stdout.write(
      `${JSON.stringify({ command: "doctor", ok: nodeOk, checks }, null, 2)}\n`,
    );
  } else {
    process.stdout.write("spec-factory doctor\n");
    for (const check of checks) {
      const icon = check.available ? "OK" : "--";
      process.stdout.write(`  [${icon}] ${check.name.padEnd(10)} ${check.detail}\n`);
    }
  }

  return nodeOk ? 0 : 1;
}
