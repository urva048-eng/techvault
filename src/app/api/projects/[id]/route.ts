import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/supabase/server";
import { projectPatchSchema } from "@/lib/validation";

const PROFILE_SUMMARY =
  "id, full_name, username, avatar_url, university, major, skills, is_verified";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { supabase, user } = await getCurrentUserContext();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { data: project, error } = await supabase
    .from("projects")
    .select(`*, owner:profiles!projects_owner_id_fkey(${PROFILE_SUMMARY})`)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const [filesRes, membersRes, commentsRes, savedRes, myRequestRes] =
    await Promise.all([
      supabase
        .from("project_files")
        .select("*")
        .eq("project_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("project_members")
        .select(`*, profile:profiles!project_members_user_id_fkey(${PROFILE_SUMMARY})`)
        .eq("project_id", id)
        .order("joined_at", { ascending: true }),
      supabase
        .from("project_comments")
        .select(`*, author:profiles!project_comments_author_id_fkey(${PROFILE_SUMMARY})`)
        .eq("project_id", id)
        .order("created_at", { ascending: false }),
      user
        ? supabase
            .from("saved_projects")
            .select("id")
            .eq("project_id", id)
            .eq("user_id", user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      user
        ? supabase
            .from("collaboration_requests")
            .select("*")
            .eq("project_id", id)
            .eq("requester_id", user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  return NextResponse.json({
    project: {
      ...project,
      is_saved: Boolean(savedRes.data),
    },
    files: filesRes.data ?? [],
    members: membersRes.data ?? [],
    comments: commentsRes.data ?? [],
    myRequest: myRequestRes.data ?? null,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { supabase, user, profile } = await getCurrentUserContext();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: existing } = await supabase
    .from("projects")
    .select("owner_id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }
  if (existing.owner_id !== user.id && profile?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = projectPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = { ...parsed.data };
  if ("repo_url" in updates) updates.repo_url = updates.repo_url || null;
  if ("demo_url" in updates) updates.demo_url = updates.demo_url || null;
  if ("cover_image_url" in updates) {
    updates.cover_image_url = updates.cover_image_url || null;
  }

  const { data: updated, error } = await supabase
    .from("projects")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ project: updated });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { supabase, user, profile } = await getCurrentUserContext();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: existing } = await supabase
    .from("projects")
    .select("owner_id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }
  if (existing.owner_id !== user.id && profile?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
