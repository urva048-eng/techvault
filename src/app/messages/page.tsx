"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  Hash,
  Loader2,
  MessageSquare,
  Send,
  User,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { SupabaseSetupCard } from "@/components/SupabaseSetupCard";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { ConversationSummary, Message } from "@/types/database";

function MessagesInner() {
  const searchParams = useSearchParams();
  const initialConvParam = searchParams.get("conversationId");
  const configured = isSupabaseConfigured();

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(
    initialConvParam
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(configured);
  const [sending, setSending] = useState(false);
  const [unauthorized, setUnauthorized] = useState(false);

  const loadConversationsAndMessages = useCallback(
    async (convId: string | null) => {
      if (!configured) return;
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        setCurrentUserId(user?.id ?? null);
      }

      const url = convId
        ? `/api/messages?conversationId=${encodeURIComponent(convId)}`
        : "/api/messages";
      const res = await fetch(url);
      if (res.status === 401) {
        setUnauthorized(true);
        setLoading(false);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          conversations: ConversationSummary[];
          messages: Message[];
        };
        const convList = data.conversations ?? [];
        setConversations(convList);

        if (!convId && convList.length > 0) {
          const firstId = convList[0].id;
          setActiveConvId(firstId);
          const msgRes = await fetch(
            `/api/messages?conversationId=${encodeURIComponent(firstId)}`
          );
          if (msgRes.ok) {
            const msgData = (await msgRes.json()) as { messages: Message[] };
            setMessages(msgData.messages ?? []);
          }
        } else {
          setMessages(data.messages ?? []);
        }
      }
      setLoading(false);
    },
    [configured]
  );

  useEffect(() => {
    loadConversationsAndMessages(activeConvId);
  }, [activeConvId, loadConversationsAndMessages]);

  // Supabase Realtime subscription for live chat updates
  useEffect(() => {
    if (!configured || !activeConvId) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`messages:${activeConvId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${activeConvId}`,
        },
        () => {
          loadConversationsAndMessages(activeConvId);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [configured, activeConvId, loadConversationsAndMessages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConvId || !text.trim() || sending) return;
    setSending(true);
    const content = text.trim();
    setText("");
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation_id: activeConvId,
          content,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { message: Message };
        setMessages((prev) =>
          prev.some((m) => m.id === data.message.id)
            ? prev
            : [...prev, data.message]
        );
      }
    } finally {
      setSending(false);
    }
  }

  function getConversationLabel(conv: ConversationSummary): string {
    if (conv.type === "project") {
      return conv.title || conv.project?.title || "Project Channel";
    }
    const other = conv.participants.find((p) => p.user_id !== currentUserId);
    return other?.profile?.full_name || "Direct Message";
  }

  if (!configured) {
    return <SupabaseSetupCard feature="Team Messaging" />;
  }

  if (unauthorized) {
    return (
      <div className="rounded-2xl border border-blue-500/20 bg-[#0b142b]/85 p-8 text-center space-y-3">
        <p className="text-lg font-bold text-white">
          Sign in to access TechVault Messages
        </p>
        <Link
          href="/login"
          className="inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Log In
        </Link>
      </div>
    );
  }

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-blue-500/20 bg-[#0b142b]/85 p-5">
        <p className="font-mono text-xs uppercase tracking-widest text-sky-400">
          Real-Time Team Communication
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">Messages</h1>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
          <span>Loading conversations...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[500px]">
          {/* Conversation List */}
          <div className="lg:col-span-4 rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-3 space-y-2">
            <p className="px-2 py-1 font-mono text-[11px] uppercase text-slate-400">
              Channels &amp; Direct Chats ({conversations.length})
            </p>
            {conversations.length === 0 ? (
              <div className="p-5 text-xs text-slate-400 space-y-2">
                <p>No conversations yet.</p>
                <p>
                  Message a teammate from the{" "}
                  <Link
                    href="/collaboration"
                    className="text-sky-400 hover:underline"
                  >
                    Collaboration Hub
                  </Link>{" "}
                  or open a Project Team Channel.
                </p>
              </div>
            ) : (
              conversations.map((conv) => {
                const active = conv.id === activeConvId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setActiveConvId(conv.id)}
                    className={`w-full text-left rounded-xl p-3 transition-colors cursor-pointer ${
                      active
                        ? "bg-blue-600/25 border border-blue-500/40"
                        : "border border-transparent hover:bg-slate-800/60"
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      {conv.type === "project" ? (
                        <Hash className="h-4 w-4 text-sky-400 shrink-0" />
                      ) : (
                        <User className="h-4 w-4 text-emerald-400 shrink-0" />
                      )}
                      <span className="truncate">
                        {getConversationLabel(conv)}
                      </span>
                    </div>
                    {conv.last_message && (
                      <p className="mt-1 text-xs text-slate-400 truncate">
                        {conv.last_message.content}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Active Thread */}
          <div className="lg:col-span-8 flex flex-col rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 overflow-hidden">
            {activeConv ? (
              <>
                <div className="border-b border-slate-800 px-5 py-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-sky-400" />
                    <h2 className="text-sm font-bold text-white">
                      {getConversationLabel(activeConv)}
                    </h2>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {activeConv.participants.length} participants
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[420px]">
                  {messages.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-12">
                      Say hello to kick off your engineering collaboration!
                    </p>
                  ) : (
                    messages.map((msg) => {
                      const mine = msg.sender_id === currentUserId;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            mine ? "items-end" : "items-start"
                          }`}
                        >
                          <span className="text-[10px] text-slate-400 mb-1 px-1">
                            {msg.sender?.full_name || "Member"} •{" "}
                            {new Date(msg.created_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          <div
                            className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                              mine
                                ? "bg-blue-600 text-white"
                                : "border border-slate-800 bg-slate-950 text-slate-200"
                            }`}
                          >
                            {msg.content}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form
                  onSubmit={handleSend}
                  className="border-t border-slate-800 p-3 flex gap-2"
                >
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Write a message..."
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    Send
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-10 text-sm text-slate-400">
                Select a conversation to view messages.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function MessagesPage() {
  return (
    <DashboardShell>
      <Suspense fallback={<div className="h-80 rounded-2xl bg-[#0b142b]/60 animate-pulse" />}>
        <MessagesInner />
      </Suspense>
    </DashboardShell>
  );
}
