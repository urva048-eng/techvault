import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/supabase/server";
import { taskCreateSchema } from "@/lib/validation";

const PROFILE_SUMMARY =
  "id, full_name, username, avatar_url, university, major, is_verified";

async function canAccessProjectTasks(
  supabase: NonNullable<Awaited<ReturnType<typeof getCurrentUserContext>>["supabase"]>,
  projectId: string,
  userId: string,
  role?: string
) {
  if (role === "admin") return true;
  const [{ data: project }, { data: membership }] = await Promise.all([
    supabase.from("projects").select("owner_id").eq("id", projectId).maybeSingle(),
    supabase
      .from("project_members")
      .select("id")
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  return Boolean(project?.owner_id === userId || membership);
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await context.params;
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

  const allowed = await canAccessProjectTasks(
    supabase,
    projectId,
    user.id,
    profile?.role
  );
  if (!allowed) {
    return NextResponse.json(
      { error: "Only project team members can view team tasks." },
      { status: 403 }
    );
  }

  const { data: tasks, error } = await supabase
    .from("project_tasks")
    .select(
      `*, assignee:profiles!project_tasks_assigned_to_fkey(${PROFILE_SUMMARY})`
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ tasks: tasks ?? [] });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await context.params;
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

  const allowed = await canAccessProjectTasks(
    supabase,
    projectId,
    user.id,
    profile?.role
  );
  if (!allowed) {
    return NextResponse.json(
      { error: "Only project team members can create team tasks." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = taskCreateSchema.safeParse({
    ...(typeof body === "object" && body !== null ? body : {}),
    project_id: projectId,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid task payload." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const { data: task, error } = await supabase
    .from("project_tasks")
    .insert({
      project_id: projectId,
      created_by: user.id,
      assigned_to: input.assigned_to || null,
      title: input.title,
      description: input.description,
      status: input.status,
      priority: input.priority,
      due_date: input.due_date || null,
    })
    .select(
      `*, assignee:profiles!project_tasks_assigned_to_fkey(${PROFILE_SUMMARY})`
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ task }, { status: 201 });
}
