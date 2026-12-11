import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/supabase/server";
import { projectPayloadSchema } from "@/lib/validation";
import type { ProjectOwnerSummary, ProjectWithOwner } from "@/types/database";

const OWNER_SELECT =
  "id, full_name, username, avatar_url, university, major, is_verified";

export async function GET(request: NextRequest) {
  const { supabase, user } = await getCurrentUserContext();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured yet.", configured: false, projects: [] },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
  const category = searchParams.get("category")?.trim() ?? "";
  const difficulty = searchParams.get("difficulty")?.trim() ?? "";
  const stage = searchParams.get("stage")?.trim() ?? "";
  const status = searchParams.get("status")?.trim() ?? "";
  const sort = searchParams.get("sort")?.trim() ?? "newest";
  const mine = searchParams.get("mine") === "true";
  const savedOnly = searchParams.get("saved") === "true";
  const limitParam = Number(searchParams.get("limit") ?? "40");
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(limitParam, 1), 100)
    : 40;

  let savedIds = new Set<string>();
  if (user) {
    const { data: savedRows } = await supabase
      .from("saved_projects")
      .select("project_id")
      .eq("user_id", user.id);
    savedIds = new Set((savedRows ?? []).map((r) => r.project_id as string));
  }

  if (savedOnly && !user) {
    return NextResponse.json({ projects: [], total: 0 });
  }
  if (savedOnly && savedIds.size === 0) {
    return NextResponse.json({ projects: [], total: 0 });
  }

  let query = supabase
    .from("projects")
    .select(`*, owner:profiles!projects_owner_id_fkey(${OWNER_SELECT})`)
    .eq("moderation_status", "approved");

  if (category && category !== "All") {
    query = query.eq("category", category);
  }
  if (difficulty && difficulty !== "All") {
    query = query.eq("difficulty", difficulty);
  }
  if (stage && stage !== "All") {
    query = query.eq("stage", stage);
  }
  if (status && status !== "All") {
    query = query.eq("status", status);
  }
  if (mine && user) {
    query = query.eq("owner_id", user.id);
  }
  if (savedOnly) {
    query = query.in("id", Array.from(savedIds));
  }

  if (sort === "trending") {
    query = query
      .order("saves_count", { ascending: false })
      .order("members_count", { ascending: false })
      .order("created_at", { ascending: false });
  } else if (sort === "featured") {
    query = query
      .order("is_featured", { ascending: false })
      .order("saves_count", { ascending: false })
      .order("created_at", { ascending: false });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  query = query.limit(limit);

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let projects = ((data ?? []) as Array<ProjectWithOwner & { owner: ProjectOwnerSummary | null }>).map(
    (item) => ({
      ...item,
      is_saved: savedIds.has(item.id),
    })
  );

  if (q) {
    projects = projects.filter((proj) => {
      const haystack = [
        proj.title,
        proj.tagline,
        proj.description,
        proj.category,
        proj.difficulty,
        ...(proj.tech_stack ?? []),
        ...(proj.looking_for_roles ?? []),
        proj.owner?.full_name ?? "",
        proj.owner?.university ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  return NextResponse.json({ projects, total: projects.length });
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
      { error: "Please sign in to upload a project." },
      { status: 401 }
    );
  }
  if (profile?.is_suspended) {
    return NextResponse.json(
      { error: "Your account is currently suspended from publishing projects." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = projectPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid project data." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const { data: created, error } = await supabase
    .from("projects")
    .insert({
      owner_id: user.id,
      title: input.title,
      tagline: input.tagline,
      description: input.description,
      problem_statement: input.problem_statement,
      architecture_notes: input.architecture_notes,
      category: input.category,
      difficulty: input.difficulty,
      stage: input.stage,
      status: input.status,
      tech_stack: input.tech_stack,
      looking_for_roles: input.looking_for_roles,
      repo_url: input.repo_url || null,
      demo_url: input.demo_url || null,
      cover_image_url: input.cover_image_url || null,
    })
    .select(`*, owner:profiles!projects_owner_id_fkey(${OWNER_SELECT})`)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ project: created }, { status: 201 });
}
