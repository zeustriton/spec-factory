import type { FactoryMode, LoadedCore, ToolId } from "../core/schemas.js";
import type { PlannedFile } from "../fs/writer.js";

export interface AdapterContext {
  core: LoadedCore;
  mode: FactoryMode;
  targetDir: string;
}

export interface ToolAdapter {
  readonly id: ToolId;
  readonly displayName: string;
  readonly skillsDir?: string;
  readonly legacyDirs?: readonly string[];
  readonly requiresIdeReload?: boolean;
  generate(context: AdapterContext): PlannedFile[];
}
