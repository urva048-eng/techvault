import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/supabase/server";

export async function GET() {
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
  if (profile?.role !== "admin" && profile?.role !== "moderator") {
    return NextResponse.json(
      { error: "Admin or moderator access required." },
      { status: 403 }
    );
  }

  const [usersRes, projectsRes, reportsRes, aiRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("projects")
      .select(
        "*, owner:profiles!projects_owner_id_fkey(id, full_name, email, university)"
      )
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("project_reports")
      .select(
        "*, project:projects!project_reports_project_id_fkey(id, title, category, moderation_status), reporter:profiles!project_reports_reporter_id_fkey(id, full_name, email)"
      )
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("ai_interactions")
      .select("id", { count: "exact", head: true }),
  ]);

  return NextResponse.json({
    users: usersRes.data ?? [],
    projects: projectsRes.data ?? [],
    reports: reportsRes.data ?? [],
    stats: {
      totalUsers: (usersRes.data ?? []).length,
      totalProjects: (projectsRes.data ?? []).length,
      openReports: (reportsRes.data ?? []).filter((r) => r.status === "open").length,
      totalAiRuns: aiRes.count ?? 0,
    },
  });
}

export async function PATCH(request: NextRequest) {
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
  const isStaff = profile?.role === "admin" || profile?.role === "moderator";
  if (!isStaff) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const targetType = String(body.targetType ?? "");
  const targetId = String(body.targetId ?? "");
  if (!targetType || !targetId) {
    return NextResponse.json(
      { error: "Missing targetType or targetId." },
      { status: 400 }
    );
  }

  if (targetType === "project") {
    if (profile?.role !== "admin") {
      return NextResponse.json(
        { error: "Only admins can update project moderation or featured state." },
        { status: 403 }
      );
    }
    const updates: Record<string, unknown> = {};
    if (
      typeof body.moderation_status === "string" &&
      ["approved", "flagged", "removed"].includes(body.moderation_status)
    ) {
      updates.moderation_status = body.moderation_status;
    }
    if (typeof body.is_featured === "boolean") {
      updates.is_featured = body.is_featured;
    }
    const { data, error } = await supabase
      .from("projects")
      .update(updates)
      .eq("id", targetId)
      .select("*")
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ project: data });
  }

  if (targetType === "report") {
    const status = String(body.status ?? "");
    if (!["open", "reviewed", "dismissed", "actioned"].includes(status)) {
      return NextResponse.json({ error: "Invalid report status." }, { status: 400 });
    }
    const { data, error } = await supabase
      .from("project_reports")
      .update({
        status,
        resolution_note:
          typeof body.resolution_note === "string" ? body.resolution_note : null,
        resolved_by: user.id,
      })
      .eq("id", targetId)
      .select("*")
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ report: data });
  }

  if (targetType === "user") {
    if (profile?.role !== "admin") {
      return NextResponse.json(
        { error: "Only admins can manage user roles or suspension." },
        { status: 403 }
      );
    }
    const updates: Record<string, unknown> = {};
    if (typeof body.is_verified === "boolean") updates.is_verified = body.is_verified;
    if (typeof body.is_suspended === "boolean") updates.is_suspended = body.is_suspended;
    if (
      typeof body.role === "string" &&
      ["student", "moderator", "admin"].includes(body.role)
    ) {
      updates.role = body.role;
    }
    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", targetId)
      .select("*")
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ user: data });
  }

  return NextResponse.json({ error: "Unsupported targetType." }, { status: 400 });
}
