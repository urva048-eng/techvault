import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/supabase/server";
import { messageSendSchema } from "@/lib/validation";

const PROFILE_SUMMARY =
  "id, full_name, username, avatar_url, university, major, is_verified";

export async function GET(request: NextRequest) {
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

  const conversationId = new URL(request.url).searchParams.get("conversationId");

  const { data: participations, error: partError } = await supabase
    .from("conversation_participants")
    .select("conversation_id")
    .eq("user_id", user.id);

  if (partError) {
    return NextResponse.json({ error: partError.message }, { status: 500 });
  }

  const convIds = (participations ?? []).map((p) => p.conversation_id as string);
  if (convIds.length === 0) {
    return NextResponse.json({ conversations: [], messages: [] });
  }

  const [{ data: conversations }, { data: allParticipants }, { data: latestMessages }] =
    await Promise.all([
      supabase
        .from("conversations")
        .select("*, project:projects!conversations_project_id_fkey(id, title)")
        .in("id", convIds)
        .order("updated_at", { ascending: false }),
      supabase
        .from("conversation_participants")
        .select(
          `*, profile:profiles!conversation_participants_user_id_fkey(${PROFILE_SUMMARY})`
        )
        .in("conversation_id", convIds),
      supabase
        .from("messages")
        .select(
          `*, sender:profiles!messages_sender_id_fkey(${PROFILE_SUMMARY})`
        )
        .in("conversation_id", convIds)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

  const participantsByConv = new Map<string, unknown[]>();
  for (const row of allParticipants ?? []) {
    const list = participantsByConv.get(row.conversation_id) ?? [];
    list.push(row);
    participantsByConv.set(row.conversation_id, list);
  }

  const lastMessageByConv = new Map<string, unknown>();
  for (const msg of latestMessages ?? []) {
    if (!lastMessageByConv.has(msg.conversation_id)) {
      lastMessageByConv.set(msg.conversation_id, msg);
    }
  }

  const enrichedConversations = (conversations ?? []).map((conv) => ({
    ...conv,
    participants: participantsByConv.get(conv.id) ?? [],
    last_message: lastMessageByConv.get(conv.id) ?? null,
  }));

  let activeMessages: unknown[] = [];
  if (conversationId && convIds.includes(conversationId)) {
    const { data: msgs } = await supabase
      .from("messages")
      .select(
        `*, sender:profiles!messages_sender_id_fkey(${PROFILE_SUMMARY})`
      )
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .limit(200);
    activeMessages = msgs ?? [];

    await supabase
      .from("conversation_participants")
      .update({ last_read_at: new Date().toISOString() })
      .eq("conversation_id", conversationId)
      .eq("user_id", user.id);
  }

  return NextResponse.json({
    conversations: enrichedConversations,
    messages: activeMessages,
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
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile?.is_suspended) {
    return NextResponse.json(
      { error: "Suspended accounts cannot send messages." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (body.action === "open_direct") {
    const targetUserId = String(body.target_user_id ?? "");
    if (!targetUserId) {
      return NextResponse.json(
        { error: "Missing target_user_id." },
        { status: 400 }
      );
    }
    const { data: convId, error } = await supabase.rpc(
      "get_or_create_direct_conversation",
      { p_target_user_id: targetUserId }
    );
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ conversationId: convId });
  }

  if (body.action === "open_project") {
    const projectId = String(body.project_id ?? "");
    if (!projectId) {
      return NextResponse.json({ error: "Missing project_id." }, { status: 400 });
    }
    const { data: convId, error } = await supabase.rpc(
      "get_or_create_project_conversation",
      { p_project_id: projectId }
    );
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ conversationId: convId });
  }

  const parsed = messageSendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid message." },
      { status: 400 }
    );
  }

  const { data: msg, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: parsed.data.conversation_id,
      sender_id: user.id,
      content: parsed.data.content,
    })
    .select(`*, sender:profiles!messages_sender_id_fkey(${PROFILE_SUMMARY})`)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  return NextResponse.json({ message: msg }, { status: 201 });
}
