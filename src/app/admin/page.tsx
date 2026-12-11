"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Flag,
  FolderGit2,
  Loader2,
  Shield,
  Star,
  Users,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { SupabaseSetupCard } from "@/components/SupabaseSetupCard";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Profile, Project, ProjectReport } from "@/types/database";

interface AdminProject extends Project {
  owner?: { id: string; full_name: string; email: string } | null;
}

export default function AdminPage() {
  const configured = isSupabaseConfigured();

  const [loading, setLoading] = useState(configured);
  const [forbidden, setForbidden] = useState(false);
  const [tab, setTab] = useState<"reports" | "projects" | "users">("reports");
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalProjects: 0,
    openReports: 0,
    totalAiRuns: 0,
  });
  const [reports, setReports] = useState<ProjectReport[]>([]);
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);

  const loadAdminData = useCallback(async () => {
    if (!configured) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin");
      if (res.status === 401 || res.status === 403) {
        setForbidden(true);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          stats: typeof stats;
          reports: ProjectReport[];
          projects: AdminProject[];
          users: Profile[];
        };
        setStats(data.stats);
        setReports(data.reports ?? []);
        setProjects(data.projects ?? []);
        setUsers(data.users ?? []);
        setForbidden(false);
      }
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  async function patchAdmin(payload: Record<string, unknown>) {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await loadAdminData();
    }
  }

  if (!configured) {
    return (
      <DashboardShell>
        <SupabaseSetupCard feature="Admin Dashboard" />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell isStaff={!forbidden}>
      <div className="space-y-6">
        <div className="rounded-2xl border border-purple-500/25 bg-[#0b142b]/90 p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-purple-300 flex items-center gap-1.5">
            <Shield className="h-4 w-4" />
            Platform Governance
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white">
            Admin &amp; Moderation Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage reported projects, feature high-quality student builds, and
            verify university profiles.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-purple-400" />
            <span>Loading moderation console...</span>
          </div>
        ) : forbidden ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 space-y-3 text-sm text-amber-100">
            <p className="font-bold">Admin or Moderator Role Required</p>
            <p className="text-xs text-slate-300">
              For security, all new student sign-ups start with the{" "}
              <code className="font-mono">student</code> role. Promote your
              account in the Supabase SQL Editor:
            </p>
            <pre className="rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-sky-300 overflow-x-auto">
              update public.profiles set role = &apos;admin&apos; where email =
              &apos;your-email@university.edu&apos;;
            </pre>
          </div>
        ) : (
          <>
            {/* KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/85 p-4">
                <p className="text-xs text-slate-400">Registered Students</p>
                <p className="mt-1 text-2xl font-bold font-mono text-white">
                  {stats.totalUsers}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/85 p-4">
                <p className="text-xs text-slate-400">Total Projects</p>
                <p className="mt-1 text-2xl font-bold font-mono text-white">
                  {stats.totalProjects}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/85 p-4">
                <p className="text-xs text-slate-400">Open Reports</p>
                <p className="mt-1 text-2xl font-bold font-mono text-amber-300">
                  {stats.openReports}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/85 p-4">
                <p className="text-xs text-slate-400">AI Runs Logged</p>
                <p className="mt-1 text-2xl font-bold font-mono text-sky-300">
                  {stats.totalAiRuns}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { key: "reports", label: `Reports (${reports.length})`, icon: Flag },
                {
                  key: "projects",
                  label: `Projects (${projects.length})`,
                  icon: FolderGit2,
                },
                { key: "users", label: `Users (${users.length})`, icon: Users },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() =>
                      setTab(t.key as "reports" | "projects" | "users")
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                      tab === t.key
                        ? "bg-purple-600 text-white"
                        : "border border-slate-800 bg-[#0b142b] text-slate-300"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {tab === "reports" && (
              <div className="space-y-3">
                {reports.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/70 p-8 text-center text-sm text-slate-400">
                    No project reports submitted.
                  </div>
                ) : (
                  reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-2xl border border-slate-800 bg-[#0b142b]/85 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 font-mono text-amber-200 uppercase">
                            {rep.status}
                          </span>
                          <Link
                            href={`/projects/${rep.project_id}`}
                            className="font-bold text-white hover:text-sky-300"
                          >
                            {rep.project?.title ?? rep.project_id}
                          </Link>
                        </div>
                        <p className="text-sm text-slate-200">{rep.reason}</p>
                        {rep.details && (
                          <p className="text-xs text-slate-400">{rep.details}</p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            patchAdmin({
                              targetType: "report",
                              targetId: rep.id,
                              status: "dismissed",
                            })
                          }
                          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                        >
                          Dismiss
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await patchAdmin({
                              targetType: "project",
                              targetId: rep.project_id,
                              moderation_status: "flagged",
                            });
                            await patchAdmin({
                              targetType: "report",
                              targetId: rep.id,
                              status: "actioned",
                            });
                          }}
                          className="rounded-lg bg-red-600/80 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                        >
                          Flag Project
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "projects" && (
              <div className="space-y-3">
                {projects.map((proj) => (
                  <div
                    key={proj.id}
                    className="rounded-2xl border border-slate-800 bg-[#0b142b]/85 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <Link
                        href={`/projects/${proj.id}`}
                        className="font-bold text-white hover:text-sky-300"
                      >
                        {proj.title}
                      </Link>
                      <p className="text-xs text-slate-400">
                        {proj.category} • By{" "}
                        {proj.owner?.full_name || proj.owner?.email} •{" "}
                        <span className="font-mono text-sky-300">
                          {proj.moderation_status}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          patchAdmin({
                            targetType: "project",
                            targetId: proj.id,
                            is_featured: !proj.is_featured,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 cursor-pointer ${
                          proj.is_featured
                            ? "border-sky-400/50 bg-sky-500/20 text-sky-200"
                            : "border-slate-700 text-slate-300"
                        }`}
                      >
                        <Star className="h-3.5 w-3.5" />
                        {proj.is_featured ? "Featured" : "Feature"}
                      </button>
                      <select
                        value={proj.moderation_status}
                        onChange={(e) =>
                          patchAdmin({
                            targetType: "project",
                            targetId: proj.id,
                            moderation_status: e.target.value,
                          })
                        }
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="approved">approved</option>
                        <option value="flagged">flagged</option>
                        <option value="removed">removed</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === "users" && (
              <div className="space-y-3">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-2xl border border-slate-800 bg-[#0b142b]/85 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-white">
                          {u.full_name || u.email}
                        </span>
                        {u.is_verified && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {u.email} • {u.university || "Unlisted University"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          patchAdmin({
                            targetType: "user",
                            targetId: u.id,
                            is_verified: !u.is_verified,
                          })
                        }
                        className={`rounded-lg border px-3 py-1.5 cursor-pointer ${
                          u.is_verified
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                            : "border-slate-700 text-slate-300"
                        }`}
                      >
                        {u.is_verified ? "Verified" : "Verify"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patchAdmin({
                            targetType: "user",
                            targetId: u.id,
                            is_suspended: !u.is_suspended,
                          })
                        }
                        className={`rounded-lg border px-3 py-1.5 cursor-pointer ${
                          u.is_suspended
                            ? "border-red-500/40 bg-red-500/20 text-red-200"
                            : "border-slate-700 text-slate-300"
                        }`}
                      >
                        {u.is_suspended ? "Suspended" : "Suspend"}
                      </button>
                      <select
                        value={u.role}
                        onChange={(e) =>
                          patchAdmin({
                            targetType: "user",
                            targetId: u.id,
                            role: e.target.value,
                          })
                        }
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="student">student</option>
                        <option value="moderator">moderator</option>
                        <option value="admin">admin</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
