import { existsSync, readdirSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import type { EngineId } from "../core/engines.js";

export const ENGINE_ACTION_ALLOWLIST: Record<EngineId, readonly string[]> = {
  openspec: [
    "init",
    "status",
    "validate",
    "instructions",
    "templates",
    "schemas",
    "context",
    "doctor",
    "archive",
    "list",
    "show",
  ],
  specify: [
    "init",
    "check",
    "workflow",
    "event",
    "extension",
    "preset",
    "bundle",
    "integration",
    "version",
  ],
  "bmad-method": [],
};

export interface WorkspaceEngineArtifacts {
  openspec: {
    detected: boolean;
    rootDir: string | null;
    hasChangesDir: boolean;
    hasSpecsDir: boolean;
  };
  specify: {
    detected: boolean;
    rootDir: string | null;
    speckitSkillsCount: number;
  };
  bmad: {
    detected: boolean;
    configDir: string | null;
    outputDir: string | null;
    uxArtifacts: string[];
  };
}

function isWithinRoot(candidateReal: string, rootReal: string): boolean {
  const prefix = rootReal.endsWith(path.sep) ? rootReal : `${rootReal}${path.sep}`;
  if (process.platform === "win32") {
    return candidateReal.toLowerCase().startsWith(prefix.toLowerCase());
  }
  return candidateReal.startsWith(prefix);
}

export function resolveSafeWorkspaceFile(projectRoot: string, rawFilePath: string): string | null {
  const resolvedRoot = path.resolve(projectRoot);
  const candidate = path.isAbsolute(rawFilePath)
    ? path.resolve(rawFilePath)
    : path.resolve(resolvedRoot, rawFilePath);

  if (!existsSync(candidate)) return null;

  try {
    const rootReal = realpathSync(resolvedRoot);
    const candidateReal = realpathSync(candidate);
    if (!isWithinRoot(candidateReal, rootReal)) return null;
    return statSync(candidateReal).isFile() ? candidateReal : null;
  } catch {
    return null;
  }
}

function countSpeckitSkills(projectRoot: string): number {
  let count = 0;
  for (const rel of [path.join(".claude", "skills"), path.join(".agents", "skills"), path.join(".opencode", "skills")]) {
    const dir = path.join(projectRoot, rel);
    if (!existsSync(dir)) continue;
    try {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory() && entry.name.startsWith("speckit-")) {
          count += 1;
        }
      }
    } catch {
      // Ignore unreadable directories
    }
  }
  return count;
}

function findBmadUxArtifacts(projectRoot: string, outputDir: string, maxDepth = 3): string[] {
  const hits: string[] = [];
  let rootReal: string;
  try {
    rootReal = realpathSync(projectRoot);
  } catch {
    return hits;
  }

  function scan(dir: string, depth: number): void {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isFile() && /\.md$/i.test(entry.name) && /ux/i.test(entry.name)) {
        try {
          const fullReal = realpathSync(fullPath);
          if (isWithinRoot(fullReal, rootReal)) {
            hits.push(path.relative(projectRoot, fullPath).replace(/\\/g, "/"));
          }
        } catch {
          // Skip unreadable files
        }
      } else if (entry.isDirectory() && depth < maxDepth) {
        scan(fullPath, depth + 1);
      }
    }
  }

  scan(outputDir, 0);
  return hits.sort();
}

export function detectWorkspaceEngines(projectRoot: string): WorkspaceEngineArtifacts {
  const root = path.resolve(projectRoot);

  const openspecDir = path.join(root, "openspec");
  const hasOpenspec = existsSync(openspecDir) && statSync(openspecDir).isDirectory();

  const specifyDir = path.join(root, ".specify");
  const hasSpecifyDir = existsSync(specifyDir) && statSync(specifyDir).isDirectory();
  const speckitSkillsCount = countSpeckitSkills(root);

  const bmadConfigDir = path.join(root, "_bmad");
  const hasBmadConfig = existsSync(bmadConfigDir) && statSync(bmadConfigDir).isDirectory();
  const bmadOutputDir = path.join(root, "_bmad-output");
  const hasBmadOutput = existsSync(bmadOutputDir) && statSync(bmadOutputDir).isDirectory();
  const uxArtifacts = hasBmadOutput ? findBmadUxArtifacts(root, bmadOutputDir) : [];

  const openspecChangesDir = path.join(openspecDir, "changes");
  const openspecSpecsDir = path.join(openspecDir, "specs");

  return {
    openspec: {
      detected: hasOpenspec,
      rootDir: hasOpenspec ? "openspec" : null,
      hasChangesDir: hasOpenspec && existsSync(openspecChangesDir) && statSync(openspecChangesDir).isDirectory(),
      hasSpecsDir: hasOpenspec && existsSync(openspecSpecsDir) && statSync(openspecSpecsDir).isDirectory(),
    },
    specify: {
      detected: hasSpecifyDir || speckitSkillsCount > 0,
      rootDir: hasSpecifyDir ? ".specify" : null,
      speckitSkillsCount,
    },
    bmad: {
      detected: hasBmadConfig || hasBmadOutput,
      configDir: hasBmadConfig ? "_bmad" : null,
      outputDir: hasBmadOutput ? "_bmad-output" : null,
      uxArtifacts,
    },
  };
}
