import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/supabase/server";
import { collaborationDecisionSchema } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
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
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = collaborationDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid decision." },
      { status: 400 }
    );
  }

  const { status, reviewer_note } = parsed.data;

  if (status === "withdrawn") {
    const { data: updated, error } = await supabase
      .from("collaboration_requests")
      .update({ status: "withdrawn" })
      .eq("id", id)
      .eq("requester_id", user.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ request: updated });
  }

  // Accept or reject atomically via Supabase RPC (adds member + creates project channel)
  const { data, error } = await supabase.rpc(
    "respond_to_collaboration_request",
    {
      p_request_id: id,
      p_new_status: status,
      p_reviewer_note: reviewer_note ?? null,
    }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  return NextResponse.json({ request: data });
}
