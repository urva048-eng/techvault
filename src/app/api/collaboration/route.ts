import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/supabase/server";
import { collaborationCreateSchema } from "@/lib/validation";

const PROFILE_SUMMARY =
  "id, full_name, username, avatar_url, university, major, skills, is_verified";

export async function GET() {
  const { supabase, user } = await getCurrentUserContext();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  // Always return open collaborators directory for discovery; requests require auth
  const { data: collaborators } = await supabase
    .from("profiles")
    .select(
      "id, full_name, username, avatar_url, university, major, academic_year, bio, skills, interests, availability, is_verified"
    )
    .eq("is_suspended", false)
    .order("updated_at", { ascending: false })
    .limit(30);

  if (!user) {
    return NextResponse.json({
      incoming: [],
      outgoing: [],
      teams: [],
      collaborators: collaborators ?? [],
    });
  }

  const { data: myProjects } = await supabase
    .from("projects")
    .select("id")
    .eq("owner_id", user.id);

  const ownedIds = (myProjects ?? []).map((p) => p.id as string);

  const [incomingRes, outgoingRes, teamsRes] = await Promise.all([
    ownedIds.length > 0
      ? supabase
          .from("collaboration_requests")
          .select(
            `*, requester:profiles!collaboration_requests_requester_id_fkey(${PROFILE_SUMMARY}), project:projects!collaboration_requests_project_id_fkey(id, title, category, owner_id, status)`
          )
          .in("project_id", ownedIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase
      .from("collaboration_requests")
      .select(
        `*, requester:profiles!collaboration_requests_requester_id_fkey(${PROFILE_SUMMARY}), project:projects!collaboration_requests_project_id_fkey(id, title, category, owner_id, status)`
      )
      .eq("requester_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("project_members")
      .select(
        `*, project:projects!project_members_project_id_fkey(id, title, tagline, category, difficulty, stage, status, owner_id, members_count, tech_stack, looking_for_roles)`
      )
      .eq("user_id", user.id)
      .order("joined_at", { ascending: false }),
  ]);

  return NextResponse.json({
    incoming: incomingRes.data ?? [],
    outgoing: outgoingRes.data ?? [],
    teams: teamsRes.data ?? [],
    collaborators: (collaborators ?? []).filter((c) => c.id !== user.id),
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
      { error: "Sign in to submit a collaboration request." },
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

  const parsed = collaborationCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const { project_id, desired_role, message } = parsed.data;

  const [{ data: project }, { data: existingMember }] = await Promise.all([
    supabase
      .from("projects")
      .select("id, owner_id, moderation_status")
      .eq("id", project_id)
      .maybeSingle(),
    supabase
      .from("project_members")
      .select("id")
      .eq("project_id", project_id)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (!project || project.moderation_status !== "approved") {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }
  if (project.owner_id === user.id) {
    return NextResponse.json(
      { error: "You are already the owner of this project." },
      { status: 400 }
    );
  }
  if (existingMember) {
    return NextResponse.json(
      { error: "You are already a member of this project team." },
      { status: 400 }
    );
  }

  const { data: created, error } = await supabase
    .from("collaboration_requests")
    .insert({
      project_id,
      requester_id: user.id,
      desired_role,
      message,
      status: "pending",
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "You already have a pending request for this project." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ request: created }, { status: 201 });
}
