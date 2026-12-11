import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/supabase/server";

export async function POST(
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
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to bookmark projects." },
      { status: 401 }
    );
  }

  const { data: existing } = await supabase
    .from("saved_projects")
    .select("id")
    .eq("user_id", user.id)
    .eq("project_id", id)
    .maybeSingle();

  let saved = false;
  if (existing) {
    const { error } = await supabase
      .from("saved_projects")
      .delete()
      .eq("id", existing.id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    saved = false;
  } else {
    const { error } = await supabase
      .from("saved_projects")
      .insert({ user_id: user.id, project_id: id });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    saved = true;
  }

  const { data: proj } = await supabase
    .from("projects")
    .select("saves_count")
    .eq("id", id)
    .maybeSingle();

  return NextResponse.json({
    saved,
    saves_count: proj?.saves_count ?? 0,
  });
}
