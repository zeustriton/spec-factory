import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runNewChange, validateChangeSlug } from "../../src/cli/commands/new-change.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "sf-new-change-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("validateChangeSlug", () => {
  it("accepts valid lowercase kebab-case slugs", () => {
    expect(validateChangeSlug("user-auth-refresh")).toBe("user-auth-refresh");
    expect(validateChangeSlug("fix-123")).toBe("fix-123");
  });

  it("rejects path traversal, slashes, uppercase, spaces, and leading hyphens", () => {
    const invalid = [
      "../evil",
      "../../etc/passwd",
      "foo/bar",
      "BadSlug",
      "has space",
      " leading-space",
      "trailing-space ",
      "-leading-hyphen",
      "",
      "a".repeat(65),
    ];
    for (const bad of invalid) {
      expect(() => validateChangeSlug(bad)).toThrow(/Invalid change slug/);
    }
  });
});

describe("runNewChange", () => {
  it("scaffolds all 4 brownfield change files with slug substituted", () => {
    // Arrange
    const dir = makeTempDir();

    // Act
    const code = runNewChange({ slug: "add-rate-limit", targetDir: dir });

    // Assert
    expect(code).toBe(0);
    const base = path.join(dir, "changes", "add-rate-limit");
    const delta = readFileSync(path.join(base, "delta-spec.md"), "utf8");
    expect(delta).toContain('change_id: "add-rate-limit"');
    expect(delta).toContain("skip_specs: false");
    expect(existsSync(path.join(base, "plan.md"))).toBe(true);
    expect(existsSync(path.join(base, "tasks.md"))).toBe(true);
    expect(existsSync(path.join(base, "handoff.md"))).toBe(true);
  });

  it("sets skip_specs: true when --skip-specs is passed", () => {
    const dir = makeTempDir();
    const code = runNewChange({ slug: "docs-cleanup", skipSpecs: true, targetDir: dir });
    expect(code).toBe(0);
    const delta = readFileSync(path.join(dir, "changes", "docs-cleanup", "delta-spec.md"), "utf8");
    expect(delta).toContain("skip_specs: true");
  });

  it("does not write files during dryRun", () => {
    const dir = makeTempDir();
    const code = runNewChange({ slug: "dry-run-test", dryRun: true, targetDir: dir });
    expect(code).toBe(0);
    expect(existsSync(path.join(dir, "changes", "dry-run-test"))).toBe(false);
  });

  it("returns conflict code 2 and preserves existing files without force", () => {
    const dir = makeTempDir();
    expect(runNewChange({ slug: "existing", targetDir: dir })).toBe(0);
    const deltaPath = path.join(dir, "changes", "existing", "delta-spec.md");
    writeFileSync(deltaPath, "# Custom user delta\n", "utf8");

    expect(runNewChange({ slug: "existing", targetDir: dir })).toBe(2);
    expect(readFileSync(deltaPath, "utf8")).toBe("# Custom user delta\n");

    expect(runNewChange({ slug: "existing", force: true, targetDir: dir })).toBe(0);
    expect(readFileSync(deltaPath, "utf8")).toContain('change_id: "existing"');
  });
});
