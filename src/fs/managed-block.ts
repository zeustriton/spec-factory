export const MANAGED_START = "<!-- spec-factory:start -->";
export const MANAGED_END = "<!-- spec-factory:end -->";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const BLOCK_REGEX = new RegExp(
  `${escapeRegExp(MANAGED_START)}[\\s\\S]*?${escapeRegExp(MANAGED_END)}`,
  "m",
);

export function wrapManagedBlock(innerContent: string): string {
  const trimmed = innerContent.trim();
  return `${MANAGED_START}\n${trimmed}\n${MANAGED_END}`;
}

export function upsertManagedBlock(existing: string | null, innerContent: string): string {
  const block = wrapManagedBlock(innerContent);
  if (existing === null || existing.trim() === "") {
    return `${block}\n`;
  }

  if (BLOCK_REGEX.test(existing)) {
    const updated = existing.replace(BLOCK_REGEX, () => block);
    return updated.endsWith("\n") ? updated : `${updated}\n`;
  }

  const separator = existing.endsWith("\n\n") ? "" : existing.endsWith("\n") ? "\n" : "\n\n";
  return `${existing}${separator}${block}\n`;
}

export function extractManagedBlock(content: string): string | null {
  const match = BLOCK_REGEX.exec(content);
  return match ? match[0] : null;
}
