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

interface PreflightEntry {
  fullPath: string;
  relativePath: string;
  action: FileAction;
  contentToWrite?: string;
  hash: string;
  reason?: string;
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
  const entries: PreflightEntry[] = [];
  let hasConflicts = false;

  // Pass 1: transactional preflight — detect every conflict before mutating disk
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

      if (!exists) {
        entries.push({
          fullPath,
          relativePath: file.relativePath,
          action: "create",
          contentToWrite: nextContent,
          hash: nextHash,
        });
      } else if (
        existingRaw !== null &&
        existingRaw.replace(/\r\n/g, "\n") === nextContent.replace(/\r\n/g, "\n")
      ) {
        entries.push({
          fullPath,
          relativePath: file.relativePath,
          action: "unchanged",
          hash: nextHash,
        });
      } else {
        entries.push({
          fullPath,
          relativePath: file.relativePath,
          action: "update",
          contentToWrite: nextContent,
          hash: nextHash,
        });
      }
      continue;
    }

    const desiredHash = sha256(file.content);
    if (!exists) {
      entries.push({
        fullPath,
        relativePath: file.relativePath,
        action: "create",
        contentToWrite: file.content,
        hash: desiredHash,
      });
      continue;
    }

    const currentHash = sha256(existingRaw ?? "");
    if (currentHash === desiredHash) {
      entries.push({
        fullPath,
        relativePath: file.relativePath,
        action: "unchanged",
        hash: desiredHash,
      });
      continue;
    }

    const recordedHash = prevHashes[file.relativePath];
    const userModified = recordedHash === undefined ? true : currentHash !== recordedHash;

    if (userModified && !force) {
      hasConflicts = true;
      entries.push({
        fullPath,
        relativePath: file.relativePath,
        action: "conflict",
        hash: recordedHash ?? currentHash,
        reason: recordedHash
          ? "File was modified locally since last spec-factory sync (use --force to overwrite)"
          : "File already exists and is not managed by spec-factory (use --force to overwrite)",
      });
      continue;
    }

    entries.push({
      fullPath,
      relativePath: file.relativePath,
      action: "update",
      contentToWrite: file.content,
      hash: desiredHash,
    });
  }

  // Pass 2: apply writes only when dryRun is false and zero conflicts were detected
  const results: WriteOperationResult[] = [];
  const newHashes: Record<string, string> = {};
  const shouldWrite = !dryRun && !hasConflicts;

  for (const entry of entries) {
    newHashes[entry.relativePath] = entry.hash;
    if (shouldWrite && (entry.action === "create" || entry.action === "update") && entry.contentToWrite !== undefined) {
      mkdirSync(path.dirname(entry.fullPath), { recursive: true });
      writeFileSync(entry.fullPath, entry.contentToWrite, "utf8");
    }
    results.push({
      relativePath: entry.relativePath,
      action: entry.action,
      ...(entry.reason !== undefined ? { reason: entry.reason } : {}),
    });
  }

  return { results, newHashes, hasConflicts };
}
