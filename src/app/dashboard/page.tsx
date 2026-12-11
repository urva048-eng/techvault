import Link from "next/link";
import { Suspense } from "react";
import { DashboardClient } from "@/components/DashboardClient";
import { DashboardShell } from "@/components/DashboardShell";
import { SupabaseSetupCard } from "@/components/SupabaseSetupCard";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getCurrentUserContext } from "@/lib/supabase/server";
import type {
  CollaborationRequest,
  ProjectWithOwner,
} from "@/types/database";

export const dynamic = "force-dynamic";

const OWNER_SELECT =
  "id, full_name, username, avatar_url, university, major, is_verified";

export default async function DashboardPage() {
  const configured = isSupabaseConfigured();
  const { supabase, user, profile } = await getCurrentUserContext();
  const isStaff =
    profile?.role === "admin" || profile?.role === "moderator";

  if (!configured || !supabase) {
    return (
      <DashboardShell>
        <SupabaseSetupCard feature="Student Dashboard" />
      </DashboardShell>
    );
  }

  if (!user) {
    return (
      <DashboardShell>
        <div className="rounded-2xl border border-blue-500/20 bg-[#0b142b]/85 p-8 text-center space-y-4">
          <h1 className="text-2xl font-bold text-white">
            Sign in to access your TechVault Dashboard
          </h1>
          <p className="text-sm text-slate-300 max-w-md mx-auto">
            Track your uploaded engineering projects, manage team requests, and
            access saved bookmarks.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
            >
              Log In
            </Link>
            <Link
              href="/signup"
              className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:border-sky-400/40"
            >
              Create Account
            </Link>
          </div>
        </div>
      </DashboardShell>
    );
  }

  const [myProjRes, savedRes, joinedRes, trendingRes] = await Promise.all([
    supabase
      .from("projects")
      .select(`*, owner:profiles!projects_owner_id_fkey(${OWNER_SELECT})`)
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("saved_projects")
      .select(
        `project:projects!saved_projects_project_id_fkey(*, owner:profiles!projects_owner_id_fkey(${OWNER_SELECT}))`
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("project_members")
      .select(
        `role, project:projects!project_members_project_id_fkey(*, owner:profiles!projects_owner_id_fkey(${OWNER_SELECT}))`
      )
      .eq("user_id", user.id)
      .order("joined_at", { ascending: false }),
    supabase
      .from("projects")
      .select(`*, owner:profiles!projects_owner_id_fkey(${OWNER_SELECT})`)
      .eq("moderation_status", "approved")
      .order("saves_count", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(4),
  ]);

  const myProjects = (myProjRes.data ?? []) as ProjectWithOwner[];
  const ownedIds = myProjects.map((p) => p.id);

  const incomingRes =
    ownedIds.length > 0
      ? await supabase
          .from("collaboration_requests")
          .select(
            "*, requester:profiles!collaboration_requests_requester_id_fkey(id, full_name, username, avatar_url, university, major), project:projects!collaboration_requests_project_id_fkey(id, title, category, owner_id, status)"
          )
          .in("project_id", ownedIds)
          .eq("status", "pending")
          .order("created_at", { ascending: false })
      : { data: [] };

  const savedProjects = (savedRes.data ?? [])
    .map((row) => (row as unknown as { project: ProjectWithOwner | null }).project)
    .filter((p): p is ProjectWithOwner => Boolean(p));

  const savedSet = new Set(savedProjects.map((p) => p.id));

  const joinedProjects = (joinedRes.data ?? []) as unknown as Array<{
    role: string;
    project: ProjectWithOwner | null;
  }>;

  const trendingProjects = ((trendingRes.data ?? []) as ProjectWithOwner[]).map(
    (p) => ({ ...p, is_saved: savedSet.has(p.id) })
  );

  return (
    <DashboardShell isStaff={isStaff}>
      <Suspense fallback={<div className="h-64 rounded-2xl bg-[#0b142b]/60 animate-pulse" />}>
        <DashboardClient
          profile={profile}
          userEmail={user.email ?? ""}
          initialMyProjects={myProjects.map((p) => ({
            ...p,
            is_saved: savedSet.has(p.id),
          }))}
          initialSavedProjects={savedProjects}
          initialJoinedProjects={joinedProjects}
          initialTrending={trendingProjects}
          initialIncomingCount={(incomingRes.data ?? []).length}
          initialIncomingRequests={(incomingRes.data ?? []) as CollaborationRequest[]}
        />
      </Suspense>
    </DashboardShell>
  );
}
