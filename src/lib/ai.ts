import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { getActiveAiModel, isAiConfigured } from "@/lib/supabase/config";
import type { Profile, Project } from "@/types/database";

// ============================================================================
// ZOD RESPONSE SCHEMAS (validated server-side after AI JSON output)
// ============================================================================

export const ideaGeneratorOutputSchema = z.object({
  ideas: z
    .array(
      z.object({
        title: z.string(),
        tagline: z.string(),
        difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]),
        problemStatement: z.string(),
        architectureOutline: z.string(),
        techStack: z.array(z.string()),
        neededRoles: z.array(z.string()),
        milestones: z.array(z.string()),
        estimatedWeeks: z.number().int().min(1).max(52),
      })
    )
    .min(1),
});

export const smartRecommendationOutputSchema = z.object({
  summary: z.string(),
  recommendations: z.array(
    z.object({
      projectId: z.string(),
      matchScore: z.number().min(0).max(100),
      suggestedRole: z.string(),
      reasons: z.array(z.string()),
    })
  ),
});

export const teammateMatchingOutputSchema = z.object({
  summary: z.string(),
  matches: z.array(
    z.object({
      userId: z.string(),
      compatibilityScore: z.number().min(0).max(100),
      recommendedRole: z.string(),
      matchedSkills: z.array(z.string()),
      gapCoverage: z.string(),
      suggestedOutreach: z.string(),
    })
  ),
});

export const descriptionGeneratorOutputSchema = z.object({
  tagline: z.string(),
  description: z.string(),
  problemStatement: z.string(),
  architectureNotes: z.string(),
  suggestedTechStack: z.array(z.string()),
  suggestedRoles: z.array(z.string()),
});

export const projectReviewerOutputSchema = z.object({
  overallScore: z.number().min(0).max(100),
  readinessLevel: z.string(),
  executiveSummary: z.string(),
  strengths: z.array(z.string()),
  technicalGaps: z.array(z.string()),
  actionableImprovements: z.array(z.string()),
  securityAndDocsChecklist: z.array(z.string()),
});

export const assistantChatOutputSchema = z.object({
  reply: z.string(),
  interactionId: z.string().optional(),
  suggestedNextSteps: z.array(z.string()),
});

// ============================================================================
// JSON SCHEMAS FOR GEMINI INTERACTIONS API (response_format)
// ============================================================================

const IDEA_JSON_SCHEMA = {
  type: "object",
  properties: {
    ideas: {
      type: "array",
      description: "Three distinct practical engineering semester project ideas.",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          tagline: { type: "string" },
          difficulty: {
            type: "string",
            enum: ["Beginner", "Intermediate", "Advanced"],
          },
          problemStatement: { type: "string" },
          architectureOutline: { type: "string" },
          techStack: { type: "array", items: { type: "string" } },
          neededRoles: { type: "array", items: { type: "string" } },
          milestones: { type: "array", items: { type: "string" } },
          estimatedWeeks: { type: "integer" },
        },
        required: [
          "title",
          "tagline",
          "difficulty",
          "problemStatement",
          "architectureOutline",
          "techStack",
          "neededRoles",
          "milestones",
          "estimatedWeeks",
        ],
      },
    },
  },
  required: ["ideas"],
};

const RECOMMENDATION_JSON_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    recommendations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          projectId: { type: "string" },
          matchScore: { type: "number" },
          suggestedRole: { type: "string" },
          reasons: { type: "array", items: { type: "string" } },
        },
        required: ["projectId", "matchScore", "suggestedRole", "reasons"],
      },
    },
  },
  required: ["summary", "recommendations"],
};

const TEAMMATE_MATCH_JSON_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    matches: {
      type: "array",
      items: {
        type: "object",
        properties: {
          userId: { type: "string" },
          compatibilityScore: { type: "number" },
          recommendedRole: { type: "string" },
          matchedSkills: { type: "array", items: { type: "string" } },
          gapCoverage: { type: "string" },
          suggestedOutreach: { type: "string" },
        },
        required: [
          "userId",
          "compatibilityScore",
          "recommendedRole",
          "matchedSkills",
          "gapCoverage",
          "suggestedOutreach",
        ],
      },
    },
  },
  required: ["summary", "matches"],
};

const DESCRIPTION_JSON_SCHEMA = {
  type: "object",
  properties: {
    tagline: { type: "string" },
    description: { type: "string" },
    problemStatement: { type: "string" },
    architectureNotes: { type: "string" },
    suggestedTechStack: { type: "array", items: { type: "string" } },
    suggestedRoles: { type: "array", items: { type: "string" } },
  },
  required: [
    "tagline",
    "description",
    "problemStatement",
    "architectureNotes",
    "suggestedTechStack",
    "suggestedRoles",
  ],
};

const REVIEWER_JSON_SCHEMA = {
  type: "object",
  properties: {
    overallScore: { type: "number" },
    readinessLevel: { type: "string" },
    executiveSummary: { type: "string" },
    strengths: { type: "array", items: { type: "string" } },
    technicalGaps: { type: "array", items: { type: "string" } },
    actionableImprovements: { type: "array", items: { type: "string" } },
    securityAndDocsChecklist: { type: "array", items: { type: "string" } },
  },
  required: [
    "overallScore",
    "readinessLevel",
    "executiveSummary",
    "strengths",
    "technicalGaps",
    "actionableImprovements",
    "securityAndDocsChecklist",
  ],
};

const CHAT_JSON_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string" },
    suggestedNextSteps: { type: "array", items: { type: "string" } },
  },
  required: ["reply", "suggestedNextSteps"],
};

// ============================================================================
// CORE MODEL INVOCATION (Gemini Interactions API + Optional OpenAI Fallback)
// ============================================================================

export class AiConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiConfigurationError";
  }
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

async function runStructuredPrompt<T>({
  systemInstruction,
  prompt,
  jsonSchema,
  zodSchema,
  previousInteractionId,
  store = false,
}: {
  systemInstruction: string;
  prompt: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
  previousInteractionId?: string;
  store?: boolean;
}): Promise<{ data: T; modelUsed: string; interactionId?: string }> {
  if (!isAiConfigured()) {
    throw new AiConfigurationError(
      "Live AI is not configured. Set GEMINI_API_KEY (or AI_PROVIDER=openai + OPENAI_API_KEY) in .env.local."
    );
  }

  const { provider, model } = getActiveAiModel();

  if (provider === "openai") {
    const baseUrl = (
      process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1"
    ).replace(/\/$/, "");
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `${systemInstruction}\nReturn ONLY valid JSON matching schema: ${JSON.stringify(
              jsonSchema
            )}`,
          },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenAI API error (${response.status}): ${errText}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = payload.choices?.[0]?.message?.content ?? "";
    const parsed = zodSchema.parse(JSON.parse(stripJsonCodeFences(raw)));
    return { data: parsed, modelUsed: model };
  }

  // Default: Google Gemini Interactions API (@google/genai >= 3.8.0)
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const interaction = await ai.interactions.create({
    model,
    input: prompt,
    system_instruction: systemInstruction,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: jsonSchema,
    },
    ...(previousInteractionId
      ? { previous_interaction_id: previousInteractionId }
      : {}),
    store,
  });

  const rawText = interaction.output_text ?? "";
  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = zodSchema.parse(JSON.parse(stripJsonCodeFences(rawText)));
  return {
    data: parsed,
    modelUsed: model,
    interactionId: interaction.id,
  };
}

// ============================================================================
// 5 CORE AI FEATURES + MULTI-TURN ASSISTANT
// ============================================================================

export async function generateEngineeringIdeas(input: {
  field: string;
  difficulty: string;
  interests: string;
  constraints?: string;
}) {
  return runStructuredPrompt({
    systemInstruction:
      "You are TechVault's Principal Engineering Mentor. Propose realistic, buildable, open-source university engineering semester projects with clear hardware/software architecture, concrete tech stacks, and team roles.",
    prompt: [
      `Generate 3 distinct engineering project ideas.`,
      `Engineering Field: ${input.field}`,
      `Difficulty Level: ${input.difficulty}`,
      `Areas of Interest: ${input.interests}`,
      input.constraints ? `Constraints/Resources: ${input.constraints}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    jsonSchema: IDEA_JSON_SCHEMA,
    zodSchema: ideaGeneratorOutputSchema,
  });
}

export async function recommendProjectsForStudent(input: {
  student: Pick<
    Profile,
    "full_name" | "major" | "academic_year" | "skills" | "interests"
  >;
  projects: Array<
    Pick<
      Project,
      | "id"
      | "title"
      | "tagline"
      | "category"
      | "difficulty"
      | "stage"
      | "status"
      | "tech_stack"
      | "looking_for_roles"
    >
  >;
  extraGoal?: string;
}) {
  if (input.projects.length === 0) {
    return {
      data: {
        summary: "No projects are currently available to rank.",
        recommendations: [],
      },
      modelUsed: getActiveAiModel().model,
    };
  }

  const catalog = input.projects.slice(0, 25);
  const result = await runStructuredPrompt({
    systemInstruction:
      "You are TechVault's Smart Project Recommender. Rank the best-matching existing projects from the provided catalog ONLY (never invent projectIds) based on skill alignment, growth value, and open team roles.",
    prompt: JSON.stringify(
      {
        student: input.student,
        extraGoal: input.extraGoal || "Find high-impact semester collaborations",
        availableProjects: catalog,
      },
      null,
      2
    ),
    jsonSchema: RECOMMENDATION_JSON_SCHEMA,
    zodSchema: smartRecommendationOutputSchema,
  });

  const validIds = new Set(catalog.map((p) => p.id));
  result.data.recommendations = result.data.recommendations
    .filter((rec) => validIds.has(rec.projectId))
    .slice(0, 5);

  return result;
}

export async function matchTeammatesForProject(input: {
  project: Pick<
    Project,
    | "id"
    | "title"
    | "tagline"
    | "description"
    | "category"
    | "difficulty"
    | "tech_stack"
    | "looking_for_roles"
  >;
  candidates: Array<
    Pick<
      Profile,
      | "id"
      | "full_name"
      | "university"
      | "major"
      | "academic_year"
      | "skills"
      | "interests"
      | "availability"
      | "bio"
    >
  >;
  extraNotes?: string;
}) {
  if (input.candidates.length === 0) {
    return {
      data: {
        summary:
          "No candidate student profiles are available yet outside your current project team.",
        matches: [],
      },
      modelUsed: getActiveAiModel().model,
    };
  }

  const candidatePool = input.candidates.slice(0, 30);
  const result = await runStructuredPrompt({
    systemInstruction:
      "You are TechVault's AI Team Matcher. Evaluate the candidate students ONLY from the provided list (never invent userIds) and recommend the strongest potential collaborators with concrete role assignments and outreach messages.",
    prompt: JSON.stringify(
      {
        project: input.project,
        extraNotes: input.extraNotes || "",
        candidates: candidatePool,
      },
      null,
      2
    ),
    jsonSchema: TEAMMATE_MATCH_JSON_SCHEMA,
    zodSchema: teammateMatchingOutputSchema,
  });

  const validIds = new Set(candidatePool.map((c) => c.id));
  result.data.matches = result.data.matches
    .filter((m) => validIds.has(m.userId))
    .slice(0, 6);

  return result;
}

export async function generateProjectDescription(input: {
  title: string;
  category: string;
  rough_notes: string;
  tech_stack: string[];
  difficulty: string;
}) {
  return runStructuredPrompt({
    systemInstruction:
      "You are TechVault's Engineering Technical Writer. Transform rough student project notes into clear, compelling, technically rigorous open-source project documentation ready for showcase and team recruitment.",
    prompt: JSON.stringify(input, null, 2),
    jsonSchema: DESCRIPTION_JSON_SCHEMA,
    zodSchema: descriptionGeneratorOutputSchema,
  });
}

export async function reviewEngineeringProject(input: {
  title: string;
  category: string;
  description: string;
  problem_statement?: string;
  architecture_notes?: string;
  tech_stack: string[];
  repo_url?: string | null;
}) {
  return runStructuredPrompt({
    systemInstruction:
      "You are a Senior Systems Architect & University Capstone Reviewer. Give an honest, constructive technical critique covering architecture clarity, feasibility, security/testing readiness, and concrete next engineering steps.",
    prompt: JSON.stringify(input, null, 2),
    jsonSchema: REVIEWER_JSON_SCHEMA,
    zodSchema: projectReviewerOutputSchema,
  });
}

export async function runAssistantChat(input: {
  message: string;
  previousInteractionId?: string;
  context?: string;
}) {
  const result = await runStructuredPrompt({
    systemInstruction:
      "You are TechVault AI, a practical engineering mentor helping university students scope open-source projects, select hardware/software stacks, debug architecture bottlenecks, and organize team workflows.",
    prompt: input.context
      ? `Context:\n${input.context}\n\nStudent Question:\n${input.message}`
      : input.message,
    jsonSchema: CHAT_JSON_SCHEMA,
    zodSchema: assistantChatOutputSchema,
    previousInteractionId: input.previousInteractionId,
    store: true,
  });

  return {
    ...result,
    data: {
      ...result.data,
      interactionId: result.interactionId,
    },
  };
}
