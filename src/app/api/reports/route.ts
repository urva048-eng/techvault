import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/supabase/server";
import { reportCreateSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const { supabase, user } = await getCurrentUserContext();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to submit a moderation report." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = reportCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid report data." },
      { status: 400 }
    );
  }

  const { data: report, error } = await supabase
    .from("project_reports")
    .insert({
      project_id: parsed.data.project_id,
      reporter_id: user.id,
      reason: parsed.data.reason,
      details: parsed.data.details,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ report }, { status: 201 });
}
