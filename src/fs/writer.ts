import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type FileManifest, sha256 } from "./fingerprint.js";
import { extractManagedBlock, upsertManagedBlock } from "./managed-block.js";

export interface PlannedFile {
  relativePath: string;
  content: string;
  kind: "file" | "managed-block";
}

export type FileAction = "create" | "update" | "unchanged" | "conflict";

export interface WriteOperationResult {
  relativePath: string;
  action: FileAction;
  reason?: string;
}

export interface WriteOptions {
  dryRun?: boolean;
  force?: boolean;
  previousManifest?: FileManifest | null;
}

export interface WriteSummary {
  results: WriteOperationResult[];
  newHashes: Record<string, string>;
  hasConflicts: boolean;
}

function isSafeRelativePath(targetDir: string, relativePath: string): boolean {
  if (path.isAbsolute(relativePath)) return false;
  const resolvedRoot = path.resolve(targetDir);
  const resolvedTarget = path.resolve(targetDir, relativePath);
  return resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`);
}

export function applyPlannedFiles(
  targetDir: string,
  files: PlannedFile[],
  options: WriteOptions = {},
): WriteSummary {
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const prevHashes = options.previousManifest?.hashes ?? {};
  const results: WriteOperationResult[] = [];
  const newHashes: Record<string, string> = {};
  let hasConflicts = false;

  for (const file of files) {
    if (!isSafeRelativePath(targetDir, file.relativePath)) {
      throw new Error(`Refusing to write outside target directory: ${file.relativePath}`);
    }

    const fullPath = path.join(targetDir, file.relativePath);
    const exists = existsSync(fullPath);
    const existingRaw = exists ? readFileSync(fullPath, "utf8") : null;

    if (file.kind === "managed-block") {
      const nextContent = upsertManagedBlock(existingRaw, file.content);
      const managedOnly = extractManagedBlock(nextContent) ?? nextContent;
      const nextHash = sha256(managedOnly);
      newHashes[file.relativePath] = nextHash;

      if (!exists) {
        if (!dryRun) {
          mkdirSync(path.dirname(fullPath), { recursive: true });
          writeFileSync(fullPath, nextContent, "utf8");
        }
        results.push({ relativePath: file.relativePath, action: "create" });
      } else if (
        existingRaw !== null &&
        existingRaw.replace(/\r\n/g, "\n") === nextContent.replace(/\r\n/g, "\n")
      ) {
        results.push({ relativePath: file.relativePath, action: "unchanged" });
      } else {
        if (!dryRun) {
          writeFileSync(fullPath, nextContent, "utf8");
        }
        results.push({ relativePath: file.relativePath, action: "update" });
      }
      continue;
    }

    const desiredHash = sha256(file.content);
    if (!exists) {
      if (!dryRun) {
        mkdirSync(path.dirname(fullPath), { recursive: true });
        writeFileSync(fullPath, file.content, "utf8");
      }
      newHashes[file.relativePath] = desiredHash;
      results.push({ relativePath: file.relativePath, action: "create" });
      continue;
    }

    const currentHash = sha256(existingRaw ?? "");
    if (currentHash === desiredHash) {
      newHashes[file.relativePath] = desiredHash;
      results.push({ relativePath: file.relativePath, action: "unchanged" });
      continue;
    }

    const recordedHash = prevHashes[file.relativePath];
    const userModified = recordedHash === undefined ? true : currentHash !== recordedHash;

    if (userModified && !force) {
      hasConflicts = true;
      newHashes[file.relativePath] = recordedHash ?? currentHash;
      results.push({
        relativePath: file.relativePath,
        action: "conflict",
        reason: recordedHash
          ? "File was modified locally since last spec-factory sync (use --force to overwrite)"
          : "File already exists and is not managed by spec-factory (use --force to overwrite)",
      });
      continue;
    }

    if (!dryRun) {
      writeFileSync(fullPath, file.content, "utf8");
    }
    newHashes[file.relativePath] = desiredHash;
    results.push({ relativePath: file.relativePath, action: "update" });
  }

  return { results, newHashes, hasConflicts };
}
