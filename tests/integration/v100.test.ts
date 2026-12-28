import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

interface PackageJson {
  name: string;
  version: string;
  repository?: { type?: string; url?: string };
  homepage?: string;
  bugs?: { url?: string };
  publishConfig?: { access?: string };
  files?: string[];
  scripts?: Record<string, string>;
  bin?: Record<string, string>;
}

describe("v1.0.0 public npm release readiness", () => {
  it("declares complete npm metadata, public access, and prepublishOnly guard", () => {
    const pkg = JSON.parse(readFileSync(path.resolve("package.json"), "utf8")) as PackageJson;
    expect(pkg.name).toBe("spec-factory");
    expect(pkg.version).toMatch(/^[1-9]\d*\.\d+\.\d+$/);
    expect(pkg.repository?.type).toBe("git");
    expect(pkg.repository?.url).toContain("github.com/zeustriton/spec-factory");
    expect(pkg.homepage).toContain("github.com/zeustriton/spec-factory");
    expect(pkg.bugs?.url).toContain("github.com/zeustriton/spec-factory/issues");
    expect(pkg.publishConfig?.access).toBe("public");
    expect(pkg.scripts?.prepublishOnly).toContain("validate");
    expect(pkg.bin?.["spec-factory"]).toBe("./dist/cli/index.js");
  });

  it("restricts published files allowlist and excludes private/dev directories", () => {
    const pkg = JSON.parse(readFileSync(path.resolve("package.json"), "utf8")) as PackageJson;
    const files = pkg.files ?? [];
    expect(files).toEqual(expect.arrayContaining(["dist", "core", "README.md", "CHANGELOG.md", "LICENSE"]));
    for (const forbidden of ["changes", "tests", ".spec-factory", ".github", "HANDOFF.md"]) {
      expect(files).not.toContain(forbidden);
    }
  });

  it("emits LF shebang in dist/cli/index.js for Linux/macOS npx compatibility", () => {
    const tsconfig = JSON.parse(readFileSync(path.resolve("tsconfig.json"), "utf8")) as {
      compilerOptions?: { newLine?: string };
    };
    expect(tsconfig.compilerOptions?.newLine?.toLowerCase()).toBe("lf");

    const cliPath = path.resolve("dist/cli/index.js");
    expect(existsSync(cliPath)).toBe(true);
    const header = readFileSync(cliPath).subarray(0, 24);
    expect(header.toString("utf8").startsWith("#!/usr/bin/env node\n")).toBe(true);
    expect(header.includes(13)).toBe(false);
  });

  it("configures tag-triggered release workflow with SHA pins, provenance, and tag==version guard", () => {
    const rel = readFileSync(path.resolve(".github/workflows/release.yml"), "utf8");
    expect(rel).toContain('tags: ["v*"]');
    expect(rel).toContain("id-token: write");
    expect(rel).toContain("contents: read");
    expect(rel).toContain("GITHUB_REF_NAME");
    expect(rel).toContain("npm publish --provenance --access public");
    expect(rel).toContain("actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683");
    expect(rel).toContain("actions/setup-node@39370e3970a6d050c480ffad4ff0ed4d3fdee5af");
  });
});
