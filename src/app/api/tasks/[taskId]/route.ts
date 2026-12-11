import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/supabase/server";
import { taskUpdateSchema } from "@/lib/validation";

const PROFILE_SUMMARY =
  "id, full_name, username, avatar_url, university, major, is_verified";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> }
) {
  const { taskId } = await context.params;
  const { supabase, user } = await getCurrentUserContext();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = taskUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid task update." },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = { ...parsed.data };
  if ("assigned_to" in updates) updates.assigned_to = updates.assigned_to || null;
  if ("due_date" in updates) updates.due_date = updates.due_date || null;

  const { data: task, error } = await supabase
    .from("project_tasks")
    .update(updates)
    .eq("id", taskId)
    .select(
      `*, assignee:profiles!project_tasks_assigned_to_fkey(${PROFILE_SUMMARY})`
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  return NextResponse.json({ task });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ taskId: string }> }
) {
  const { taskId } = await context.params;
  const { supabase, user } = await getCurrentUserContext();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { error } = await supabase
    .from("project_tasks")
    .delete()
    .eq("id", taskId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  return NextResponse.json({ deleted: true });
}
