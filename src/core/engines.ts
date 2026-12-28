export type EngineId = "specify" | "openspec" | "bmad-method";

export interface PlatformInstallHints {
  macos?: string;
  linux?: string;
  windows?: string;
}

export type EngineIntegrationMode = "bridged" | "passthrough";

export interface ExternalToolSpec {
  id: string;
  displayName: string;
  command: string;
  versionArgs: string[];
  installArgs?: string[];
  installArgsByPlatform?: {
    macos?: string[];
    linux?: string[];
    windows?: string[];
  };
  installCommand: string;
  installHints?: PlatformInstallHints;
  purpose: string;
  group: "engine" | "mcp" | "scanner";
  required: boolean;
  integrationMode?: EngineIntegrationMode;
  capabilities?: readonly string[];
}

export const UPSTREAM_ENGINES: readonly ExternalToolSpec[] = [
  {
    id: "specify",
    displayName: "GitHub Spec Kit",
    command: "specify",
    versionArgs: ["--version"],
    installArgs: ["uv", "tool", "install", "specify-cli", "--from", "git+https://github.com/github/spec-kit.git"],
    installCommand: "uv tool install specify-cli --from git+https://github.com/github/spec-kit.git",
    purpose: "Greenfield SDD engine (constitution, specify, plan, tasks)",
    group: "engine",
    required: true,
    integrationMode: "bridged",
    capabilities: ["engine-run:init,check,workflow,event,extension,preset,bundle,integration,version", "detect:.specify/,speckit-*"],
  },
  {
    id: "openspec",
    displayName: "OpenSpec",
    command: "openspec",
    versionArgs: ["--version"],
    installArgs: ["npm", "install", "-g", "@fission-ai/openspec"],
    installCommand: "npm install -g @fission-ai/openspec",
    purpose: "Brownfield delta-spec engine (explore, propose, apply, archive)",
    group: "engine",
    required: true,
    integrationMode: "bridged",
    capabilities: ["engine-run:init,status,validate,instructions,archive,context,schemas,templates,doctor,list,show", "archive-bridge", "detect:openspec/"],
  },
  {
    id: "bmad-method",
    displayName: "BMAD-METHOD",
    command: "bmad-method",
    versionArgs: ["--version"],
    installArgs: ["npm", "install", "-g", "bmad-method"],
    installCommand: "npm install -g bmad-method",
    purpose: "Agile multi-agent engine (Fast Lane / Full Depth workflows)",
    group: "engine",
    required: true,
    integrationMode: "passthrough",
    capabilities: ["delegate-passthrough", "ux-import:_bmad-output/"],
  },
];

export const MCP_TOOLS: readonly ExternalToolSpec[] = [
  {
    id: "codebase-memory-mcp",
    displayName: "codebase-memory-mcp",
    command: "codebase-memory-mcp",
    versionArgs: ["--version"],
    installCommand: "See https://github.com/DeusData/codebase-memory-mcp (binary in ~/.local/bin)",
    installHints: {
      macos: "See https://github.com/DeusData/codebase-memory-mcp (binary in ~/.local/bin)",
      linux: "See https://github.com/DeusData/codebase-memory-mcp (binary in ~/.local/bin)",
      windows: "Download Windows binary from https://github.com/DeusData/codebase-memory-mcp/releases",
    },
    purpose: "Persistent AST knowledge graph MCP for token-efficient codebase memory",
    group: "mcp",
    required: false,
  },
  {
    id: "semgrep-mcp",
    displayName: "Semgrep MCP",
    command: "semgrep-mcp",
    versionArgs: ["--version"],
    installArgs: ["uv", "tool", "install", "semgrep-mcp"],
    installCommand: "uv tool install semgrep-mcp  # or https://github.com/semgrep/mcp",
    installHints: {
      macos: "uv tool install semgrep-mcp  # or https://github.com/semgrep/mcp",
      linux: "uv tool install semgrep-mcp  # or https://github.com/semgrep/mcp",
      windows: "uv tool install semgrep-mcp  # or https://github.com/semgrep/mcp",
    },
    purpose: "MCP server for real-time OWASP security audits during AI code generation",
    group: "mcp",
    required: false,
  },
];

export const SECURITY_SCANNERS: readonly ExternalToolSpec[] = [
  {
    id: "gitleaks",
    displayName: "Gitleaks",
    command: "gitleaks",
    versionArgs: ["version"],
    installArgsByPlatform: {
      macos: ["brew", "install", "gitleaks"],
      windows: ["winget", "install", "--id", "Gitleaks.Gitleaks", "--exact", "--accept-source-agreements"],
    },
    installCommand: "brew install gitleaks",
    installHints: {
      macos: "brew install gitleaks",
      linux: "Download release from https://github.com/gitleaks/gitleaks/releases (or brew install gitleaks)",
      windows: "winget install Gitleaks.Gitleaks  # or scoop install gitleaks",
    },
    purpose: "Secret scanning for git history & staged diffs",
    group: "scanner",
    required: false,
  },
  {
    id: "semgrep",
    displayName: "Semgrep",
    command: "semgrep",
    versionArgs: ["--version"],
    installCommand: "brew install semgrep",
    installHints: {
      macos: "brew install semgrep",
      linux: "uv tool install semgrep  # or pipx install semgrep",
      windows: "uv tool install semgrep  # or pipx install semgrep (WSL recommended for full rule support)",
    },
    purpose: "SAST static security analysis (p/owasp-top-ten)",
    group: "scanner",
    required: false,
  },
  {
    id: "pre-commit",
    displayName: "pre-commit",
    command: "pre-commit",
    versionArgs: ["--version"],
    installCommand: "brew install pre-commit  # or uv tool install pre-commit",
    installHints: {
      macos: "brew install pre-commit  # or uv tool install pre-commit",
      linux: "uv tool install pre-commit  # or apt install pre-commit",
      windows: "uv tool install pre-commit  # or winget install Python.Python.3.12 + pipx",
    },
    purpose: "Git pre-commit hook manager blocking bad commits locally",
    group: "scanner",
    required: false,
  },
  {
    id: "osv-scanner",
    displayName: "OSV-Scanner",
    command: "osv-scanner",
    versionArgs: ["--version"],
    installArgsByPlatform: {
      macos: ["brew", "install", "osv-scanner"],
      windows: ["winget", "install", "--id", "Google.OSVScanner", "--exact", "--accept-source-agreements"],
    },
    installCommand: "brew install osv-scanner",
    installHints: {
      macos: "brew install osv-scanner",
      linux: "Download release from https://github.com/google/osv-scanner/releases (or brew install osv-scanner)",
      windows: "winget install Google.OSVScanner  # or scoop install osv-scanner",
    },
    purpose: "Multi-ecosystem dependency vulnerability scanner (Node, Python, Go, Java, .NET)",
    group: "scanner",
    required: false,
  },
  {
    id: "trivy",
    displayName: "Trivy",
    command: "trivy",
    versionArgs: ["--version"],
    installArgsByPlatform: {
      macos: ["brew", "install", "trivy"],
      windows: ["winget", "install", "--id", "AquaSecurity.Trivy", "--exact", "--accept-source-agreements"],
    },
    installCommand: "brew install trivy",
    installHints: {
      macos: "brew install trivy",
      linux: "apt install trivy  # or https://trivy.dev/latest/getting-started/installation/",
      windows: "winget install AquaSecurity.Trivy  # or scoop install trivy",
    },
    purpose: "Container, IaC, and dependency vulnerability scanner",
    group: "scanner",
    required: false,
  },
  {
    id: "k6",
    displayName: "Grafana k6",
    command: "k6",
    versionArgs: ["version"],
    installCommand: "brew install k6",
    installHints: {
      macos: "brew install k6",
      linux: "apt install k6  # or https://grafana.com/docs/k6/latest/set-up/install-k6/",
      windows: "winget install k6 --source winget  # or scoop install k6",
    },
    purpose: "Load, stress, spike, and soak performance testing",
    group: "scanner",
    required: false,
  },
];

export function getInstallHintForPlatform(
  spec: ExternalToolSpec,
  platform: NodeJS.Platform = process.platform,
): string {
  if (platform === "win32") return spec.installHints?.windows ?? spec.installCommand;
  if (platform === "darwin") return spec.installHints?.macos ?? spec.installCommand;
  return spec.installHints?.linux ?? spec.installCommand;
}

export function getInstallArgsForPlatform(
  spec: ExternalToolSpec,
  platform: NodeJS.Platform = process.platform,
): string[] | undefined {
  if (platform === "win32") return spec.installArgsByPlatform?.windows ?? spec.installArgs;
  if (platform === "darwin") return spec.installArgsByPlatform?.macos ?? spec.installArgs;
  return spec.installArgsByPlatform?.linux ?? spec.installArgs;
}

export function findEngineById(id: string): ExternalToolSpec | undefined {
  const normalized = id.trim().toLowerCase();
  return UPSTREAM_ENGINES.find((e) => e.id === normalized);
}

export const ALL_ENGINE_IDS: readonly EngineId[] = ["specify", "openspec", "bmad-method"];
