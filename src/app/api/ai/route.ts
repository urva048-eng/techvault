import { NextRequest, NextResponse } from "next/server";
import {
  AiConfigurationError,
  generateEngineeringIdeas,
  generateProjectDescription,
  matchTeammatesForProject,
  recommendProjectsForStudent,
  reviewEngineeringProject,
  runAssistantChat,
} from "@/lib/ai";
import { isAiConfigured } from "@/lib/supabase/config";
import { getCurrentUserContext } from "@/lib/supabase/server";
import { aiRequestSchema } from "@/lib/validation";
import type { Profile, Project } from "@/types/database";

export async function GET() {
  const { supabase, user } = await getCurrentUserContext();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured.", aiConfigured: isAiConfigured(), history: [] },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json(
      { aiConfigured: isAiConfigured(), history: [] },
      { status: 200 }
    );
  }

  const { data: history, error } = await supabase
    .from("ai_interactions")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    aiConfigured: isAiConfigured(),
    history: history ?? [],
  });
}

export async function POST(request: NextRequest) {
  const { supabase, user, profile } = await getCurrentUserContext();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to use the TechVault AI Assistant." },
      { status: 401 }
    );
  }
  if (profile?.is_suspended) {
    return NextResponse.json(
      { error: "Your account is currently suspended." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = aiRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid AI request." },
      { status: 400 }
    );
  }

  const payload = parsed.data;

  try {
    let promptSummary = "";
    let aiResult: { data: unknown; modelUsed: string; interactionId?: string };

    if (payload.feature === "idea_generator") {
      promptSummary = `${payload.field} (${payload.difficulty}): ${payload.interests}`;
      aiResult = await generateEngineeringIdeas({
        field: payload.field,
        difficulty: payload.difficulty,
        interests: payload.interests,
        constraints: payload.constraints,
      });
    } else if (payload.feature === "smart_recommendation") {
      const { data: projects } = await supabase
        .from("projects")
        .select(
          "id, title, tagline, category, difficulty, stage, status, tech_stack, looking_for_roles"
        )
        .eq("moderation_status", "approved")
        .neq("owner_id", user.id)
        .order("saves_count", { ascending: false })
        .limit(25);

      const skills =
        payload.skills && payload.skills.length > 0
          ? payload.skills
          : profile?.skills ?? [];
      const interests = payload.interests
        ? payload.interests.split(",").map((s) => s.trim()).filter(Boolean)
        : profile?.interests ?? [];

      promptSummary = `Recommend projects for ${skills.join(", ") || profile?.major || "student"}`;
      aiResult = await recommendProjectsForStudent({
        student: {
          full_name: profile?.full_name || "Student",
          major: profile?.major || "Engineering",
          academic_year: profile?.academic_year || "Undergraduate",
          skills,
          interests,
        },
        projects: (projects ?? []) as Array<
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
        >,
        extraGoal: payload.goal,
      });
    } else if (payload.feature === "teammate_matching") {
      const { data: project } = await supabase
        .from("projects")
        .select(
          "id, title, tagline, description, category, difficulty, tech_stack, looking_for_roles"
        )
        .eq("id", payload.project_id)
        .maybeSingle();

      if (!project) {
        return NextResponse.json(
          { error: "Target project not found." },
          { status: 404 }
        );
      }

      const [{ data: existingMembers }, { data: candidates }] = await Promise.all([
        supabase
          .from("project_members")
          .select("user_id")
          .eq("project_id", payload.project_id),
        supabase
          .from("profiles")
          .select(
            "id, full_name, university, major, academic_year, skills, interests, availability, bio"
          )
          .eq("is_suspended", false)
          .limit(35),
      ]);

      const memberIds = new Set(
        (existingMembers ?? []).map((m) => m.user_id as string)
      );
      const filteredCandidates = ((candidates ?? []) as Profile[]).filter(
        (c) => !memberIds.has(c.id) && c.id !== user.id
      );

      promptSummary = `Teammate match for ${project.title}`;
      aiResult = await matchTeammatesForProject({
        project: project as Project,
        candidates: filteredCandidates,
        extraNotes: payload.extra_notes,
      });
    } else if (payload.feature === "description_generator") {
      promptSummary = `Draft description for ${payload.title}`;
      aiResult = await generateProjectDescription({
        title: payload.title,
        category: payload.category,
        rough_notes: payload.rough_notes,
        tech_stack: payload.tech_stack,
        difficulty: payload.difficulty,
      });
    } else if (payload.feature === "project_reviewer") {
      promptSummary = `Architecture review for ${payload.title}`;
      aiResult = await reviewEngineeringProject({
        title: payload.title,
        category: payload.category,
        description: payload.description,
        problem_statement: payload.problem_statement,
        architecture_notes: payload.architecture_notes,
        tech_stack: payload.tech_stack,
        repo_url: payload.repo_url,
      });
    } else {
      promptSummary = payload.message.slice(0, 120);
      aiResult = await runAssistantChat({
        message: payload.message,
        previousInteractionId: payload.previous_interaction_id,
        context: payload.context,
      });
    }

    await supabase.from("ai_interactions").insert({
      user_id: user.id,
      feature_type: payload.feature,
      prompt_summary: promptSummary,
      input_payload: payload as unknown as Record<string, unknown>,
      output_payload: aiResult.data as Record<string, unknown>,
      model_used: aiResult.modelUsed,
    });

    return NextResponse.json({
      feature: payload.feature,
      modelUsed: aiResult.modelUsed,
      result: aiResult.data,
    });
  } catch (err) {
    if (err instanceof AiConfigurationError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to run AI request.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
