import { z } from "zod";
import {
  AVAILABILITY_OPTIONS,
  DIFFICULTY_LEVELS,
  PROJECT_STAGES,
  PROJECT_STATUSES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "./constants";

const optionalUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("https://") ||
      val.startsWith("http://"),
    { message: "URL must start with http:// or https://" }
  )
  .optional()
  .nullable();

export const projectPayloadSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  tagline: z.string().trim().min(5, "Tagline must be at least 5 characters").max(200),
  description: z
    .string()
    .trim()
    .min(20, "Description must be at least 20 characters")
    .max(5000),
  problem_statement: z.string().trim().max(2500).default(""),
  architecture_notes: z.string().trim().max(3500).default(""),
  category: z.string().trim().min(2).max(100),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]).default("Intermediate"),
  stage: z
    .enum(PROJECT_STAGES as [string, ...string[]])
    .default("Prototype"),
  status: z
    .enum(PROJECT_STATUSES as [string, ...string[]])
    .default("Looking for Team"),
  tech_stack: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  looking_for_roles: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  repo_url: optionalUrlSchema,
  demo_url: optionalUrlSchema,
  cover_image_url: optionalUrlSchema,
});

export const projectPatchSchema = projectPayloadSchema.partial();

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(100).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-zA-Z0-9_.-]+$/, "Username may contain letters, numbers, _, ., -")
    .optional()
    .nullable(),
  university: z.string().trim().max(150).optional(),
  major: z.string().trim().max(150).optional(),
  academic_year: z.string().trim().max(60).optional(),
  bio: z.string().trim().max(1500).optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  interests: z.array(z.string().trim().min(1).max(50)).max(25).optional(),
  achievements: z.array(z.string().trim().min(1).max(160)).max(20).optional(),
  github_url: optionalUrlSchema,
  linkedin_url: optionalUrlSchema,
  portfolio_url: optionalUrlSchema,
  avatar_url: optionalUrlSchema,
  availability: z
    .enum(AVAILABILITY_OPTIONS as [string, ...string[]])
    .optional(),
});

export const collaborationCreateSchema = z.object({
  project_id: z.string().uuid(),
  desired_role: z.string().trim().min(2).max(80),
  message: z.string().trim().min(10, "Tell the owner why you fit this project").max(1500),
});

export const collaborationDecisionSchema = z.object({
  status: z.enum(["accepted", "rejected", "withdrawn"]),
  reviewer_note: z.string().trim().max(500).optional().nullable(),
});

export const taskCreateSchema = z.object({
  project_id: z.string().uuid(),
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(1500).default(""),
  assigned_to: z.string().uuid().optional().nullable(),
  status: z
    .enum(TASK_STATUSES.map((t) => t.value) as [string, ...string[]])
    .default("todo"),
  priority: z
    .enum(TASK_PRIORITIES.map((p) => p.value) as [string, ...string[]])
    .default("medium"),
  due_date: z.string().trim().optional().nullable(),
});

export const taskUpdateSchema = taskCreateSchema.omit({ project_id: true }).partial();

export const reportCreateSchema = z.object({
  project_id: z.string().uuid(),
  reason: z.string().trim().min(3).max(160),
  details: z.string().trim().max(1500).default(""),
});

export const commentCreateSchema = z.object({
  content: z.string().trim().min(2).max(1500),
});

export const messageSendSchema = z.object({
  conversation_id: z.string().uuid(),
  content: z.string().trim().min(1).max(3000),
});

export const aiRequestSchema = z.discriminatedUnion("feature", [
  z.object({
    feature: z.literal("idea_generator"),
    field: z.string().trim().min(2).max(100),
    difficulty: z.enum(DIFFICULTY_LEVELS as [string, ...string[]]),
    interests: z.string().trim().min(2).max(400),
    constraints: z.string().trim().max(300).optional().default(""),
  }),
  z.object({
    feature: z.literal("smart_recommendation"),
    skills: z.array(z.string().trim().min(1)).max(25).optional(),
    interests: z.string().trim().max(400).optional().default(""),
    goal: z.string().trim().max(300).optional().default(""),
  }),
  z.object({
    feature: z.literal("teammate_matching"),
    project_id: z.string().uuid(),
    extra_notes: z.string().trim().max(300).optional().default(""),
  }),
  z.object({
    feature: z.literal("description_generator"),
    title: z.string().trim().min(3).max(120),
    category: z.string().trim().min(2).max(100),
    rough_notes: z.string().trim().min(10).max(2000),
    tech_stack: z.array(z.string()).max(20).optional().default([]),
    difficulty: z.enum(DIFFICULTY_LEVELS as [string, ...string[]]).optional().default("Intermediate"),
  }),
  z.object({
    feature: z.literal("project_reviewer"),
    project_id: z.string().uuid().optional(),
    title: z.string().trim().min(3).max(120),
    category: z.string().trim().min(2).max(100),
    description: z.string().trim().min(15).max(5000),
    problem_statement: z.string().trim().max(2500).optional().default(""),
    architecture_notes: z.string().trim().max(3500).optional().default(""),
    tech_stack: z.array(z.string()).max(20).optional().default([]),
    repo_url: z.string().trim().optional().nullable(),
  }),
  z.object({
    feature: z.literal("assistant_chat"),
    message: z.string().trim().min(2).max(2000),
    previous_interaction_id: z.string().trim().optional(),
    context: z.string().trim().max(1500).optional(),
  }),
]);
