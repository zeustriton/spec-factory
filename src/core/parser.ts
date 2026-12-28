import { parse as parseYaml } from "yaml";

export interface ParsedFrontmatter {
  data: unknown;
  body: string;
}

export class FrontmatterError extends Error {
  constructor(
    message: string,
    public readonly filePath?: string,
  ) {
    super(filePath ? `${filePath}: ${message}` : message);
    this.name = "FrontmatterError";
  }
}

const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export function parseFrontmatter(raw: string, filePath?: string): ParsedFrontmatter {
  const normalized = raw.replace(/^\uFEFF/, "");
  const match = FRONTMATTER_REGEX.exec(normalized);
  if (!match) {
    throw new FrontmatterError("Missing or malformed YAML frontmatter delimiters (---)", filePath);
  }

  const yamlSource = match[1] ?? "";
  const body = (match[2] ?? "").trim();

  let data: unknown;
  try {
    data = parseYaml(yamlSource);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new FrontmatterError(`Invalid YAML frontmatter: ${reason}`, filePath);
  }

  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new FrontmatterError("YAML frontmatter must be a mapping/object", filePath);
  }

  return { data, body };
}
