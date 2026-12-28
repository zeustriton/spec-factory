import { describe, expect, it } from "vitest";
import { evaluateBootstrap, runBootstrap } from "../../src/cli/commands/bootstrap.js";
import { runDelegate } from "../../src/cli/commands/delegate.js";
import { findEngineById, MCP_TOOLS, UPSTREAM_ENGINES } from "../../src/core/engines.js";

describe("upstream engine registry", () => {
  it("defines specify, openspec, and bmad-method with install commands", () => {
    expect(UPSTREAM_ENGINES.map((e) => e.id)).toEqual(["specify", "openspec", "bmad-method"]);
    for (const engine of UPSTREAM_ENGINES) {
      expect(engine.installCommand.length).toBeGreaterThan(5);
      expect(findEngineById(engine.id)?.command).toBe(engine.command);
    }
  });

  it("includes codebase-memory-mcp in MCP_TOOLS registry", () => {
    expect(MCP_TOOLS.map((m) => m.id)).toContain("codebase-memory-mcp");
  });
});

describe("bootstrap", () => {
  it("reports missing engines and returns exit code 2 without installing by default", () => {
    const items = evaluateBootstrap(UPSTREAM_ENGINES, (cmd) => ({
      available: cmd === "specify",
      detail: cmd === "specify" ? "1.2.0" : "missing",
    }));
    expect(items.find((i) => i.id === "specify")?.installed).toBe(true);
    expect(items.find((i) => i.id === "openspec")?.action).toBe("missing");

    const code = runBootstrap({
      apply: false,
      probeFn: (cmd) => ({ available: cmd === "specify", detail: "ok" }),
    });
    expect(code).toBe(2);
  });

  it("returns exit code 0 when all required engines are installed", () => {
    const code = runBootstrap({
      apply: false,
      probeFn: () => ({ available: true, detail: "ok" }),
    });
    expect(code).toBe(0);
  });
});

describe("delegate", () => {
  it("rejects unknown engine IDs with exit code 1", () => {
    expect(runDelegate({ engine: "not-a-tool", args: [] })).toBe(1);
  });

  it("fails closed with exit code 1 when an allowlisted engine is missing", () => {
    const code = runDelegate({
      engine: "openspec",
      args: ["--version"],
      probeFn: () => ({ available: false, detail: "not found" }),
    });
    expect(code).toBe(1);
  });
});
