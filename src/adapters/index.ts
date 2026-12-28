import { type FactoryMode, type LoadedCore, type ToolId, ToolIdSchema } from "../core/schemas.js";
import type { PlannedFile } from "../fs/writer.js";
import { claudeAdapter } from "./claude.js";
import { codexAdapter } from "./codex.js";
import { cursorAdapter } from "./cursor.js";
import { opencodeAdapter } from "./opencode.js";
import { orcaAdapter } from "./orca.js";
import { renderSharedCoreFiles } from "./render.js";
import type { ToolAdapter } from "./types.js";

export const ADAPTER_REGISTRY: Record<ToolId, ToolAdapter> = {
  claude: claudeAdapter,
  opencode: opencodeAdapter,
  codex: codexAdapter,
  cursor: cursorAdapter,
  orca: orcaAdapter,
};

export const ALL_TOOL_IDS: readonly ToolId[] = [
  "claude",
  "opencode",
  "codex",
  "cursor",
  "orca",
];

export function parseToolSelection(raw: string): ToolId[] {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === "all") return [...ALL_TOOL_IDS];

  const items = trimmed
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  if (items.length === 0) {
    throw new Error(`No tools specified. Valid values: ${ALL_TOOL_IDS.join(", ")}, all`);
  }

  const seen = new Set<ToolId>();
  for (const item of items) {
    const parsed = ToolIdSchema.safeParse(item);
    if (!parsed.success) {
      throw new Error(`Unknown tool '${item}'. Valid values: ${ALL_TOOL_IDS.join(", ")}, all`);
    }
    seen.add(parsed.data);
  }
  return [...seen];
}

export function generateAllPlannedFiles(
  core: LoadedCore,
  tools: ToolId[],
  mode: FactoryMode,
  targetDir: string,
): PlannedFile[] {
  const byPath = new Map<string, PlannedFile>();

  for (const file of renderSharedCoreFiles(core, mode)) {
    byPath.set(file.relativePath, file);
  }

  for (const toolId of tools) {
    const adapter = ADAPTER_REGISTRY[toolId];
    const generated = adapter.generate({ core, mode, targetDir });
    for (const file of generated) {
      // Deduplicate shared managed files like AGENTS.md across multiple adapters
      if (!byPath.has(file.relativePath)) {
        byPath.set(file.relativePath, file);
      }
    }
  }

  return [...byPath.values()].sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}
