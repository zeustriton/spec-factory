export type EngineId = "specify" | "openspec" | "bmad-method";

export interface ExternalToolSpec {
  id: string;
  displayName: string;
  command: string;
  versionArgs: string[];
  installArgs: string[];
  installCommand: string;
  purpose: string;
  group: "engine" | "mcp" | "scanner";
  required: boolean;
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
  },
];

export const MCP_TOOLS: readonly ExternalToolSpec[] = [
  {
    id: "codebase-memory-mcp",
    displayName: "codebase-memory-mcp",
    command: "codebase-memory-mcp",
    versionArgs: ["--version"],
    installArgs: ["npm", "install", "-g", "codebase-memory-mcp"],
    installCommand: "See https://github.com/DeusData/codebase-memory-mcp (binary in ~/.local/bin)",
    purpose: "Persistent AST knowledge graph MCP for token-efficient codebase memory",
    group: "mcp",
    required: false,
  },
  {
    id: "semgrep-mcp",
    displayName: "Semgrep MCP",
    command: "semgrep-mcp",
    versionArgs: ["--version"],
    installArgs: ["uvx", "semgrep-mcp", "--version"],
    installCommand: "uv tool install semgrep-mcp  # or https://github.com/semgrep/mcp",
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
    installArgs: ["brew", "install", "gitleaks"],
    installCommand: "brew install gitleaks",
    purpose: "Secret scanning for git history & staged diffs",
    group: "scanner",
    required: false,
  },
  {
    id: "semgrep",
    displayName: "Semgrep",
    command: "semgrep",
    versionArgs: ["--version"],
    installArgs: ["brew", "install", "semgrep"],
    installCommand: "brew install semgrep",
    purpose: "SAST static security analysis (p/owasp-top-ten)",
    group: "scanner",
    required: false,
  },
  {
    id: "pre-commit",
    displayName: "pre-commit",
    command: "pre-commit",
    versionArgs: ["--version"],
    installArgs: ["brew", "install", "pre-commit"],
    installCommand: "brew install pre-commit  # or uv tool install pre-commit",
    purpose: "Git pre-commit hook manager blocking bad commits locally",
    group: "scanner",
    required: false,
  },
  {
    id: "osv-scanner",
    displayName: "OSV-Scanner",
    command: "osv-scanner",
    versionArgs: ["--version"],
    installArgs: ["brew", "install", "osv-scanner"],
    installCommand: "brew install osv-scanner",
    purpose: "Multi-ecosystem dependency vulnerability scanner (Node, Python, Go, Java, .NET)",
    group: "scanner",
    required: false,
  },
  {
    id: "trivy",
    displayName: "Trivy",
    command: "trivy",
    versionArgs: ["--version"],
    installArgs: ["brew", "install", "trivy"],
    installCommand: "brew install trivy",
    purpose: "Container, IaC, and dependency vulnerability scanner",
    group: "scanner",
    required: false,
  },
  {
    id: "k6",
    displayName: "Grafana k6",
    command: "k6",
    versionArgs: ["version"],
    installArgs: ["brew", "install", "k6"],
    installCommand: "brew install k6",
    purpose: "Load, stress, spike, and soak performance testing",
    group: "scanner",
    required: false,
  },
];

export function findEngineById(id: string): ExternalToolSpec | undefined {
  const normalized = id.trim().toLowerCase();
  return UPSTREAM_ENGINES.find((e) => e.id === normalized);
}

export const ALL_ENGINE_IDS: readonly EngineId[] = ["specify", "openspec", "bmad-method"];
