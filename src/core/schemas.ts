import { z } from "zod";

export const RoleIdSchema = z.enum([
  "spec-architect",
  "system-architect",
  "builder",
  "verifier-qa",
  "security-release",
]);

export type RoleId = z.infer<typeof RoleIdSchema>;

export const ToolIdSchema = z.enum([
  "claude",
  "opencode",
  "codex",
  "cursor",
  "orca",
]);

export type ToolId = z.infer<typeof ToolIdSchema>;

export const ModeSchema = z.enum(["hybrid", "greenfield", "brownfield"]);
export type FactoryMode = z.infer<typeof ModeSchema>;

export const RoleFrontmatterSchema = z
  .object({
    id: RoleIdSchema,
    name: z.string().min(2),
    phase: z.enum(["specify", "design", "build", "verify", "release"]),
    description: z.string().min(10),
    can_write_code: z.boolean(),
    can_approve_own_work: z.boolean(),
    inputs: z.array(z.string().min(1)).min(1),
    outputs: z.array(z.string().min(1)).min(1),
    forbidden: z.array(z.string().min(1)).min(1),
  })
  .superRefine((data, ctx) => {
    if (data.id === "builder" && data.can_approve_own_work) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["can_approve_own_work"],
        message: "builder role MUST NOT have can_approve_own_work=true (Author != Reviewer)",
      });
    }
    if (data.id !== "builder" && data.can_write_code) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["can_write_code"],
        message: `Role '${data.id}' must keep can_write_code=false to preserve separation of duties`,
      });
    }
  });

export type RoleFrontmatter = z.infer<typeof RoleFrontmatterSchema>;

export const WorkflowStepSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.string().min(1),
    type: z.literal("role"),
    role: RoleIdSchema,
    summary: z.string().min(5),
    artifacts: z.array(z.string().min(1)).min(1),
    requires_fresh_session: z.boolean().optional(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("gate"),
    message: z.string().min(5),
    options: z.tuple([z.literal("approve"), z.literal("reject")]),
    on_reject: z.enum(["abort", "return_to_build", "return_to_spec"]),
    checklist: z.string().min(1).optional(),
  }),
]);

export type WorkflowStep = z.infer<typeof WorkflowStepSchema>;

export const WorkflowFrontmatterSchema = z.object({
  id: z.enum(["greenfield", "brownfield"]),
  name: z.string().min(3),
  mode: z.enum(["greenfield", "brownfield"]),
  description: z.string().min(10),
  supports_fast_lane: z.boolean(),
  supports_skip_specs: z.boolean(),
  security_baseline: z.array(z.string().min(1)).min(1),
  steps: z.array(WorkflowStepSchema).min(3),
});

export type WorkflowFrontmatter = z.infer<typeof WorkflowFrontmatterSchema>;

export interface LoadedRole {
  frontmatter: RoleFrontmatter;
  body: string;
  filePath: string;
}

export interface LoadedWorkflow {
  frontmatter: WorkflowFrontmatter;
  body: string;
  filePath: string;
}

export interface LoadedTemplate {
  name: string;
  content: string;
  filePath: string;
}

export interface LoadedCore {
  roles: LoadedRole[];
  workflows: LoadedWorkflow[];
  templates: LoadedTemplate[];
}
