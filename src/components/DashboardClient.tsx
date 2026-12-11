"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  Bookmark,
  Database,
  Flame,
  FolderGit2,
  GitPullRequest,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { ProjectCard } from "@/components/ProjectCard";
import type {
  CollaborationRequest,
  Profile,
  ProjectWithOwner,
} from "@/types/database";

interface DashboardClientProps {
  profile: Profile | null;
  userEmail: string;
  initialMyProjects: ProjectWithOwner[];
  initialSavedProjects: ProjectWithOwner[];
  initialJoinedProjects: Array<{
    role: string;
    project: ProjectWithOwner | null;
  }>;
  initialTrending: ProjectWithOwner[];
  initialIncomingCount: number;
  initialIncomingRequests: CollaborationRequest[];
}

export function DashboardClient({
  profile,
  userEmail,
  initialMyProjects,
  initialSavedProjects,
  initialJoinedProjects,
  initialTrending,
  initialIncomingCount,
  initialIncomingRequests,
}: DashboardClientProps) {
  const searchParams = useSearchParams();
  const activeTab =
    searchParams.get("tab") === "projects" ? "projects" : "overview";

  const [myProjects, setMyProjects] =
    useState<ProjectWithOwner[]>(initialMyProjects);
  const [savedProjects, setSavedProjects] =
    useState<ProjectWithOwner[]>(initialSavedProjects);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleSeedSamples() {
    setSeeding(true);
    setSeedMessage(null);
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      const data = (await res.json()) as {
        inserted?: number;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setSeedMessage(data.error ?? "Failed to load sample projects.");
        return;
      }
      if ((data.inserted ?? 0) > 0) {
        setSeedMessage(
          `Loaded ${data.inserted} sample engineering projects! Refreshing...`
        );
        window.location.reload();
      } else {
        setSeedMessage(data.message ?? "Sample projects already present.");
      }
    } finally {
      setSeeding(false);
    }
  }

  async function handleDeleteProject(projectId: string) {
    if (!confirm("Delete this project permanently? This cannot be undone.")) {
      return;
    }
    setDeletingId(projectId);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setMyProjects((prev) => prev.filter((p) => p.id !== projectId));
      }
    } finally {
      setDeletingId(null);
    }
  }

  const displayName =
    profile?.full_name || userEmail.split("@")[0] || "Engineer";

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl border border-blue-500/20 bg-gradient-to-r from-[#0d193a] via-[#0b142b] to-[#0a1a36] p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-sky-400">
              Student Engineering Workspace
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white">
              Welcome back, {displayName}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              {profile?.university
                ? `${profile.university} • ${profile.major}`
                : profile?.major || "Complete your profile to unlock AI teammate matching."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/upload"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Upload Project
            </Link>
            <Link
              href="/ai-assistant"
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/10 px-4 py-2.5 text-sm font-semibold text-sky-300 hover:bg-sky-500/20 transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              AI Assistant
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Uploaded Projects</span>
            <FolderGit2 className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-white">
            {myProjects.length}
          </p>
        </div>

        <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Teams Joined</span>
            <Users className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-white">
            {initialJoinedProjects.length}
          </p>
        </div>

        <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Collab Requests</span>
            <GitPullRequest className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-white">
            {initialIncomingCount}
          </p>
        </div>

        <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Saved Bookmarks</span>
            <Bookmark className="h-4 w-4 text-purple-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-white">
            {savedProjects.length}
          </p>
        </div>
      </div>

      {/* Quick Starter Prompt if user has 0 projects */}
      {myProjects.length === 0 && (
        <div className="rounded-2xl border border-sky-500/25 bg-sky-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-white">
              Start with your first engineering build or load curated samples
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Publish a new project or insert 4 sample open-source engineering
              projects into your Supabase catalog for demonstration.
            </p>
            {seedMessage && (
              <p className="mt-2 text-xs text-emerald-300">{seedMessage}</p>
            )}
          </div>
          <button
            type="button"
            onClick={handleSeedSamples}
            disabled={seeding}
            className="shrink-0 inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-slate-900/90 px-4 py-2.5 text-xs font-semibold text-sky-200 hover:bg-slate-800 cursor-pointer"
          >
            {seeding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Database className="h-3.5 w-3.5" />
            )}
            Load Sample Projects
          </button>
        </div>
      )}

      {activeTab === "projects" ? (
        <div className="space-y-8">
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                My Uploaded Projects ({myProjects.length})
              </h2>
              <Link
                href="/upload"
                className="text-xs font-semibold text-sky-400 hover:text-sky-300"
              >
                + New Project
              </Link>
            </div>
            {myProjects.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/60 p-8 text-center text-sm text-slate-400">
                You haven&apos;t uploaded any projects yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {myProjects.map((project) => (
                  <div key={project.id} className="space-y-2">
                    <ProjectCard project={project} />
                    <div className="flex items-center justify-end gap-2 px-1">
                      <Link
                        href={`/projects/${project.id}`}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-sky-400/40"
                      >
                        Manage Workspace
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteProject(project.id)}
                        disabled={deletingId === project.id}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-white">
              Saved Projects ({savedProjects.length})
            </h2>
            {savedProjects.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/60 p-8 text-center text-sm text-slate-400">
                Bookmark projects on the Explore page to save them here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {savedProjects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={{ ...project, is_saved: true }}
                    onSaveToggle={(id, saved) => {
                      if (!saved) {
                        setSavedProjects((prev) =>
                          prev.filter((p) => p.id !== id)
                        );
                      }
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Pending Incoming Requests */}
          {initialIncomingRequests.length > 0 && (
            <section className="rounded-2xl border border-amber-500/25 bg-[#0b142b]/85 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <GitPullRequest className="h-4 w-4 text-amber-400" />
                  Pending Collaboration Requests
                </h2>
                <Link
                  href="/collaboration"
                  className="text-xs font-semibold text-sky-400 hover:text-sky-300"
                >
                  Review in Collaboration Hub →
                </Link>
              </div>
              <div className="divide-y divide-slate-800/80">
                {initialIncomingRequests.slice(0, 4).map((req) => (
                  <div
                    key={req.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <span className="font-semibold text-white">
                        {req.requester?.full_name || "Student"}
                      </span>{" "}
                      <span className="text-slate-400">requested</span>{" "}
                      <span className="text-sky-300 font-medium">
                        {req.desired_role}
                      </span>{" "}
                      <span className="text-slate-400">on</span>{" "}
                      <Link
                        href={`/projects/${req.project_id}`}
                        className="font-medium text-white hover:underline"
                      >
                        {req.project?.title || "Project"}
                      </Link>
                    </div>
                    <Link
                      href="/collaboration"
                      className="text-xs font-semibold text-sky-400 hover:text-sky-300"
                    >
                      Respond →
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Trending Engineering Projects */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Flame className="h-5 w-5 text-amber-400" />
                Trending Engineering Projects
              </h2>
              <Link
                href="/explore"
                className="text-xs font-semibold text-sky-400 hover:text-sky-300"
              >
                Explore all →
              </Link>
            </div>
            {initialTrending.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/60 p-8 text-center text-sm text-slate-400">
                No projects published in this Supabase instance yet. Upload a
                project or click &ldquo;Load Sample Projects&rdquo; above!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {initialTrending.map((project) => (
                  <ProjectCard key={project.id} project={project} />
                ))}
              </div>
            )}
          </section>

          {/* My Active Teams */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Active Teams ({initialJoinedProjects.length})
              </h2>
              <Link
                href="/collaboration"
                className="text-xs font-semibold text-sky-400 hover:text-sky-300"
              >
                Collaboration Hub →
              </Link>
            </div>
            {initialJoinedProjects.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/60 p-6 text-sm text-slate-400">
                Join an engineering team from Explore Projects to collaborate on
                tasks and channels.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {initialJoinedProjects.map(
                  (entry) =>
                    entry.project && (
                      <Link
                        key={entry.project.id}
                        href={`/projects/${entry.project.id}`}
                        className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/80 p-4 hover:border-sky-400/40 transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">
                            {entry.project.title}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Role:{" "}
                            <span className="text-sky-300 font-medium">
                              {entry.role}
                            </span>{" "}
                            • {entry.project.category}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300">
                          Open →
                        </span>
                      </Link>
                    )
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
