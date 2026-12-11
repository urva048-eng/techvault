import { NextRequest, NextResponse } from "next/server";
import { ALLOWED_IMAGE_MIME_TYPES, MAX_AVATAR_SIZE_BYTES } from "@/lib/constants";
import { getCurrentUserContext } from "@/lib/supabase/server";
import { profileUpdateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const { supabase, user, profile } = await getCurrentUserContext();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const targetUserId = new URL(request.url).searchParams.get("userId");

  if (targetUserId) {
    const [{ data: targetProfile }, { data: projects }, { data: memberships }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .eq("id", targetUserId)
          .maybeSingle(),
        supabase
          .from("projects")
          .select("*")
          .eq("owner_id", targetUserId)
          .eq("moderation_status", "approved")
          .order("created_at", { ascending: false }),
        supabase
          .from("project_members")
          .select(
            "role, joined_at, project:projects!project_members_project_id_fkey(id, title, category, stage, status, saves_count)"
          )
          .eq("user_id", targetUserId),
      ]);

    if (!targetProfile) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }

    return NextResponse.json({
      profile: targetProfile,
      projects: projects ?? [],
      collaborations: memberships ?? [],
    });
  }

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ data: projects }, { data: memberships }] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("project_members")
      .select(
        "role, joined_at, project:projects!project_members_project_id_fkey(id, title, category, stage, status, saves_count)"
      )
      .eq("user_id", user.id),
  ]);

  return NextResponse.json({
    profile,
    projects: projects ?? [],
    collaborations: memberships ?? [],
  });
}

export async function PATCH(request: NextRequest) {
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

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile update." },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = { ...parsed.data };
  if ("github_url" in updates) updates.github_url = updates.github_url || null;
  if ("linkedin_url" in updates) updates.linkedin_url = updates.linkedin_url || null;
  if ("portfolio_url" in updates) {
    updates.portfolio_url = updates.portfolio_url || null;
  }
  if ("avatar_url" in updates) updates.avatar_url = updates.avatar_url || null;

  const { data: updated, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ profile: updated });
}

export async function POST(request: NextRequest) {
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

  const formData = await request.formData();
  const file = formData.get("avatar");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No avatar file provided." }, { status: 400 });
  }

  if (file.size <= 0 || file.size > MAX_AVATAR_SIZE_BYTES) {
    return NextResponse.json(
      { error: "Avatar image must be between 1 byte and 3 MB." },
      { status: 400 }
    );
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Avatar must be PNG, JPEG, WEBP, or SVG." },
      { status: 400 }
    );
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${user.id}/avatar_${Date.now()}_${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(path, buffer, {
      contentType: file.type,
      upsert: true,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
  const avatarUrl = urlData.publicUrl;

  const { data: updated, error } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ avatarUrl, profile: updated });
}
