import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const MANIFEST_RELATIVE_PATH = path.join(".spec-factory", "manifest.json");

export interface FileManifest {
  version: "1";
  toolVersion: string;
  tools: string[];
  mode: string;
  withHooks?: boolean;
  hashes: Record<string, string>;
}

export function sha256(content: string): string {
  const normalized = content.replace(/\r\n/g, "\n");
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

export function readManifest(targetDir: string): FileManifest | null {
  const manifestPath = path.join(targetDir, MANIFEST_RELATIVE_PATH);
  if (!existsSync(manifestPath)) return null;
  try {
    const raw = JSON.parse(readFileSync(manifestPath, "utf8")) as unknown;
    if (
      typeof raw === "object" &&
      raw !== null &&
      "version" in raw &&
      "hashes" in raw &&
      typeof (raw as FileManifest).hashes === "object"
    ) {
      return raw as FileManifest;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeManifest(targetDir: string, manifest: FileManifest): void {
  const manifestPath = path.join(targetDir, MANIFEST_RELATIVE_PATH);
  mkdirSync(path.dirname(manifestPath), { recursive: true });
  const sortedHashes: Record<string, string> = {};
  for (const key of Object.keys(manifest.hashes).sort()) {
    const value = manifest.hashes[key];
    if (value !== undefined) {
      sortedHashes[key] = value;
    }
  }
  const normalized: FileManifest = {
    ...manifest,
    hashes: sortedHashes,
  };
  writeFileSync(manifestPath, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
}
