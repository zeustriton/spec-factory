import { describe, expect, it } from "vitest";
import { FrontmatterError, parseFrontmatter } from "../../src/core/parser.js";
import { RoleFrontmatterSchema, WorkflowFrontmatterSchema } from "../../src/core/schemas.js";

describe("parseFrontmatter", () => {
  it("parses valid YAML frontmatter and trims body", () => {
    const raw = `---\nid: builder\nname: Builder\n---\n\n## Identity\nHello\n`;
    const parsed = parseFrontmatter(raw);
    expect(parsed.data).toEqual({ id: "builder", name: "Builder" });
    expect(parsed.body).toBe("## Identity\nHello");
  });

  it("throws FrontmatterError when delimiters are missing", () => {
    expect(() => parseFrontmatter("# No frontmatter here")).toThrow(FrontmatterError);
  });

  it("throws FrontmatterError on invalid YAML", () => {
    const raw = `---\nfoo: [bar\n---\nbody`;
    expect(() => parseFrontmatter(raw)).toThrow(FrontmatterError);
  });
});

describe("RoleFrontmatterSchema", () => {
  const baseRole = {
    id: "builder",
    name: "Builder",
    phase: "build",
    description: "Implements scoped tasks with clean code and tests.",
    can_write_code: true,
    can_approve_own_work: false,
    inputs: ["tasks.md"],
    outputs: ["source changes"],
    forbidden: ["Self-approving QA gates"],
  };

  it("accepts a valid builder role", () => {
    expect(RoleFrontmatterSchema.safeParse(baseRole).success).toBe(true);
  });

  it("rejects builder with can_approve_own_work=true", () => {
    const result = RoleFrontmatterSchema.safeParse({
      ...baseRole,
      can_approve_own_work: true,
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-builder roles with can_write_code=true", () => {
    const result = RoleFrontmatterSchema.safeParse({
      ...baseRole,
      id: "verifier-qa",
      phase: "verify",
      can_write_code: true,
    });
    expect(result.success).toBe(false);
  });
});

describe("WorkflowFrontmatterSchema", () => {
  it("accepts a valid brownfield workflow with gate", () => {
    const wf = {
      id: "brownfield",
      name: "Brownfield Delta Flow",
      mode: "brownfield",
      description: "Incremental change workflow using delta specs.",
      supports_fast_lane: true,
      supports_skip_specs: true,
      security_baseline: ["OWASP Top 10:2025"],
      steps: [
        {
          id: "specify",
          type: "role",
          role: "spec-architect",
          summary: "Draft delta spec",
          artifacts: ["delta-spec.md"],
        },
        {
          id: "build",
          type: "role",
          role: "builder",
          summary: "Implement tasks",
          artifacts: ["code"],
        },
        {
          id: "qa-gate",
          type: "gate",
          message: "Independent QA pass required",
          options: ["approve", "reject"],
          on_reject: "return_to_build",
        },
      ],
    };
    expect(WorkflowFrontmatterSchema.safeParse(wf).success).toBe(true);
  });
});
