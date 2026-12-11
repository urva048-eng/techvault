"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Loader2,
  MessageSquare,
  Search,
  Users,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { SupabaseSetupCard } from "@/components/SupabaseSetupCard";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type {
  CollaborationRequest,
  Profile,
  Project,
} from "@/types/database";

interface TeamMembership {
  id: string;
  project_id: string;
  role: string;
  joined_at: string;
  project: Pick<
    Project,
    "id" | "title" | "tagline" | "category" | "status" | "members_count"
  > | null;
}

export default function CollaborationPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [incoming, setIncoming] = useState<CollaborationRequest[]>([]);
  const [outgoing, setOutgoing] = useState<CollaborationRequest[]>([]);
  const [teams, setTeams] = useState<TeamMembership[]>([]);
  const [collaborators, setCollaborators] = useState<Profile[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(configured);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<"incoming" | "outgoing" | "teams" | "directory">(
    "incoming"
  );

  const loadData = useCallback(async () => {
    if (!configured) return;
    setLoading(true);
    try {
      const res = await fetch("/api/collaboration");
      if (res.ok) {
        const data = (await res.json()) as {
          incoming: CollaborationRequest[];
          outgoing: CollaborationRequest[];
          teams: TeamMembership[];
          collaborators: Profile[];
        };
        setIncoming(data.incoming ?? []);
        setOutgoing(data.outgoing ?? []);
        setTeams(data.teams ?? []);
        setCollaborators(data.collaborators ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleDecision(
    requestId: string,
    status: "accepted" | "rejected" | "withdrawn"
  ) {
    setBusyId(requestId);
    try {
      const res = await fetch(`/api/collaboration/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleOpenDirectMessage(targetUserId: string) {
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "open_direct",
        target_user_id: targetUserId,
      }),
    });
    const data = (await res.json()) as { conversationId?: string };
    if (res.ok && data.conversationId) {
      router.push(`/messages?conversationId=${data.conversationId}`);
    } else {
      router.push("/login");
    }
  }

  async function handleOpenProjectChannel(projectId: string) {
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "open_project",
        project_id: projectId,
      }),
    });
    const data = (await res.json()) as { conversationId?: string };
    if (res.ok && data.conversationId) {
      router.push(`/messages?conversationId=${data.conversationId}`);
    }
  }

  if (!configured) {
    return (
      <DashboardShell>
        <SupabaseSetupCard feature="Collaboration Hub" />
      </DashboardShell>
    );
  }

  const filteredDirectory = collaborators.filter((person) => {
    if (!searchTerm.trim()) return true;
    const hay = [
      person.full_name,
      person.university,
      person.major,
      ...(person.skills ?? []),
      ...(person.interests ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(searchTerm.trim().toLowerCase());
  });

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-blue-500/20 bg-[#0b142b]/85 p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-sky-400">
            Team Formation &amp; Requests
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white">
            Collaboration Hub
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Review incoming join requests, manage your project teams, and
            connect with student engineers across universities.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            {
              key: "incoming",
              label: `Incoming Requests (${
                incoming.filter((r) => r.status === "pending").length
              })`,
            },
            { key: "outgoing", label: `Sent Requests (${outgoing.length})` },
            { key: "teams", label: `My Teams (${teams.length})` },
            {
              key: "directory",
              label: `Find Teammates (${collaborators.length})`,
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() =>
                setTab(
                  item.key as "incoming" | "outgoing" | "teams" | "directory"
                )
              }
              className={`rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                tab === item.key
                  ? "bg-blue-600 text-white"
                  : "border border-slate-800 bg-[#0b142b] text-slate-300 hover:border-sky-400/40"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400 gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
            <span>Loading collaboration workspace...</span>
          </div>
        ) : (
          <>
            {tab === "incoming" && (
              <div className="space-y-3">
                {incoming.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/70 p-8 text-center text-sm text-slate-400">
                    No incoming collaboration requests yet.
                  </div>
                ) : (
                  incoming.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <Link
                            href={`/profile?userId=${req.requester_id}`}
                            className="font-bold text-white hover:text-sky-300 text-sm"
                          >
                            {req.requester?.full_name || "Student Builder"}
                          </Link>
                          <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-sky-300">
                            {req.desired_role}
                          </span>
                          <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 font-mono text-[11px] text-slate-300 uppercase">
                            {req.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          Project:{" "}
                          <Link
                            href={`/projects/${req.project_id}`}
                            className="text-sky-300 hover:underline"
                          >
                            {req.project?.title}
                          </Link>{" "}
                          {req.requester?.university
                            ? `• ${req.requester.university}`
                            : ""}
                        </p>
                        <p className="text-sm text-slate-200">{req.message}</p>
                      </div>

                      {req.status === "pending" && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => handleDecision(req.id, "accepted")}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Accept
                          </button>
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => handleDecision(req.id, "rejected")}
                            className="inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "outgoing" && (
              <div className="space-y-3">
                {outgoing.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/70 p-8 text-center text-sm text-slate-400">
                    You haven&apos;t requested to join any projects yet.
                  </div>
                ) : (
                  outgoing.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <Link
                          href={`/projects/${req.project_id}`}
                          className="text-base font-bold text-white hover:text-sky-300"
                        >
                          {req.project?.title || "Engineering Project"}
                        </Link>
                        <p className="text-xs text-slate-400">
                          Requested role:{" "}
                          <span className="text-sky-300">{req.desired_role}</span>{" "}
                          • Status:{" "}
                          <span className="uppercase font-mono text-white">
                            {req.status}
                          </span>
                        </p>
                        <p className="text-xs text-slate-300">{req.message}</p>
                      </div>
                      {req.status === "pending" && (
                        <button
                          type="button"
                          onClick={() => handleDecision(req.id, "withdrawn")}
                          className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "teams" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {teams.length === 0 ? (
                  <div className="md:col-span-2 rounded-2xl border border-slate-800 bg-[#0b142b]/70 p-8 text-center text-sm text-slate-400">
                    Join or publish a project to see your active engineering teams.
                  </div>
                ) : (
                  teams.map(
                    (team) =>
                      team.project && (
                        <div
                          key={team.id}
                          className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-5 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-base font-bold text-white">
                                {team.project.title}
                              </h3>
                              <p className="text-xs text-sky-300 mt-0.5">
                                Your Role: {team.role}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-xs text-slate-300">
                              <Users className="h-3.5 w-3.5 text-sky-400" />
                              {team.project.members_count}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 line-clamp-2">
                            {team.project.tagline}
                          </p>
                          <div className="flex items-center gap-2 pt-1">
                            <Link
                              href={`/projects/${team.project.id}`}
                              className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400/40"
                            >
                              Tasks &amp; Workspace
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                handleOpenProjectChannel(team.project!.id)
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              Team Chat
                            </button>
                          </div>
                        </div>
                      )
                  )
                )}
              </div>
            )}

            {tab === "directory" && (
              <div className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filter students by skill, major, or university..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/80 pl-10 pr-4 py-2.5 text-sm text-white"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredDirectory.map((person) => (
                    <div
                      key={person.id}
                      className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Link
                            href={`/profile?userId=${person.id}`}
                            className="text-base font-bold text-white hover:text-sky-300"
                          >
                            {person.full_name || "Student Engineer"}
                          </Link>
                          <p className="text-xs text-slate-400">
                            {person.university || "University Builder"} •{" "}
                            {person.major}
                          </p>
                        </div>
                        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-300">
                          {person.availability}
                        </span>
                      </div>
                      {person.bio && (
                        <p className="text-xs text-slate-300 line-clamp-2">
                          {person.bio}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {(person.skills ?? []).slice(0, 6).map((skill) => (
                          <span
                            key={skill}
                            className="rounded-md border border-slate-800 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-sky-300"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <Link
                          href={`/profile?userId=${person.id}`}
                          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-sky-400/40"
                        >
                          View Portfolio
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleOpenDirectMessage(person.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Message
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
