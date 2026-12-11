import { NextResponse } from "next/server";
import { CURATED_SHOWCASE_PROJECTS } from "@/lib/samples";
import { getCurrentUserContext } from "@/lib/supabase/server";

export async function POST() {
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

  const { data: existing } = await supabase
    .from("projects")
    .select("title")
    .eq("owner_id", user.id);

  const existingTitles = new Set((existing ?? []).map((p) => p.title));
  const toInsert = CURATED_SHOWCASE_PROJECTS.filter(
    (sample) => !existingTitles.has(sample.title)
  ).map((sample) => ({
    owner_id: user.id,
    title: sample.title,
    tagline: sample.tagline,
    description: sample.description,
    problem_statement: sample.problem_statement,
    architecture_notes: sample.architecture_notes,
    category: sample.category,
    difficulty: sample.difficulty,
    stage: sample.stage,
    status: sample.status,
    tech_stack: sample.tech_stack,
    looking_for_roles: sample.looking_for_roles,
    repo_url: sample.repo_url,
    is_featured: sample.is_featured,
  }));

  if (toInsert.length === 0) {
    return NextResponse.json({
      inserted: 0,
      message: "Sample engineering projects are already loaded in your workspace.",
    });
  }

  const { data: created, error } = await supabase
    .from("projects")
    .insert(toInsert)
    .select("id, title");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    {
      inserted: (created ?? []).length,
      projects: created ?? [],
    },
    { status: 201 }
  );
}
