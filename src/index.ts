export { ADAPTER_REGISTRY, ALL_TOOL_IDS, generateAllPlannedFiles, parseToolSelection } from "./adapters/index.js";
export { loadCore, resolveBundledCoreDir, ValidationError } from "./core/loader.js";
export { FrontmatterError, parseFrontmatter } from "./core/parser.js";
export {
  type FactoryMode,
  type LoadedCore,
  type LoadedRole,
  type LoadedTemplate,
  type LoadedWorkflow,
  ModeSchema,
  type RoleFrontmatter,
  RoleFrontmatterSchema,
  type RoleId,
  RoleIdSchema,
  type ToolId,
  ToolIdSchema,
  type WorkflowFrontmatter,
  WorkflowFrontmatterSchema,
} from "./core/schemas.js";
export { type FileManifest, readManifest, sha256, writeManifest } from "./fs/fingerprint.js";
export { extractManagedBlock, MANAGED_END, MANAGED_START, upsertManagedBlock } from "./fs/managed-block.js";
export { applyPlannedFiles, type PlannedFile, type WriteSummary } from "./fs/writer.js";
