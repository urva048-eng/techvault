import Link from "next/link";
import {
  ArrowRight,
  Compass,
  Cpu,
  FolderKanban,
  GitBranch,
  Layers,
  MessageSquare,
  Rocket,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { ProjectCard } from "@/components/ProjectCard";
import { CURATED_SHOWCASE_PROJECTS } from "@/lib/samples";
import { isAiConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { getCurrentUserContext } from "@/lib/supabase/server";
import type { ProjectWithOwner } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabaseReady = isSupabaseConfigured();
  const aiReady = isAiConfigured();
  const { supabase, user } = await getCurrentUserContext();

  let featuredProjects: ProjectWithOwner[] = [];
  let isLiveCatalog = false;
  let counts = { projects: 0, students: 0, teams: 0 };

  if (supabase) {
    const [projRes, projCount, studentCount, memberCount] = await Promise.all([
      supabase
        .from("projects")
        .select(
          "*, owner:profiles!projects_owner_id_fkey(id, full_name, username, avatar_url, university, major, is_verified)"
        )
        .eq("moderation_status", "approved")
        .order("is_featured", { ascending: false })
        .order("saves_count", { ascending: false })
        .limit(3),
      supabase
        .from("projects")
        .select("id", { count: "exact", head: true })
        .eq("moderation_status", "approved"),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase
        .from("project_members")
        .select("id", { count: "exact", head: true }),
    ]);

    if (projRes.data && projRes.data.length > 0) {
      featuredProjects = projRes.data as ProjectWithOwner[];
      isLiveCatalog = true;
    }
    counts = {
      projects: projCount.count ?? 0,
      students: studentCount.count ?? 0,
      teams: memberCount.count ?? 0,
    };
  }

  const displayProjects =
    featuredProjects.length > 0 ? featuredProjects : CURATED_SHOWCASE_PROJECTS;

  const modules = [
    {
      icon: Rocket,
      title: "Engineering Project Vault",
      desc: "Publish hardware, embedded, AI, CAD, and full-stack software projects with architecture notes, schematics, PDFs, and GitHub repos.",
    },
    {
      icon: Sparkles,
      title: "Gemini AI Engineering Suite",
      desc: "Generate semester project ideas, get personalized project recommendations, match ideal teammates, draft specs, and receive architecture reviews.",
    },
    {
      icon: Users,
      title: "Collaboration & Task Boards",
      desc: "Send role-specific join requests, accept team members atomically, assign project tasks, and coordinate milestones together.",
    },
    {
      icon: MessageSquare,
      title: "Real-Time Team Channels",
      desc: "Direct student messaging and dedicated project team channels powered by Supabase Realtime and strict RLS access control.",
    },
    {
      icon: Compass,
      title: "Smart Discovery & Filtering",
      desc: "Filter open-source campus builds by engineering discipline, difficulty level, prototype stage, and live recruitment status.",
    },
    {
      icon: ShieldCheck,
      title: "Verified Portfolios & Safety",
      desc: "Showcase university credentials, skills, and collaboration history alongside file validation and admin moderation controls.",
    },
  ];

  return (
    <div className="relative">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-blue-500/15">
        <div className="bg-blueprint-grid absolute inset-0 opacity-60 pointer-events-none" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3.5 py-1.5 text-xs font-medium text-sky-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI-Powered Open-Source Engineering Hub</span>
                <span className="text-slate-500">•</span>
                <span className="font-mono text-[11px] text-emerald-300">
                  {aiReady ? "Gemini 4 Hydrogen Online" : "Gemini Ready"}
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
                Build, Share &amp;{" "}
                <span className="bg-gradient-to-r from-sky-400 via-blue-400 to-cyan-300 bg-clip-text text-transparent">
                  Collaborate
                </span>{" "}
                on Real Engineering Projects.
              </h1>

              <p className="max-w-2xl text-base sm:text-lg leading-relaxed text-slate-300">
                TechVault unifies GitHub-style project showcasing, student
                engineering portfolios, team task boards, and Gemini AI
                mentorship so university builders can turn ideas into working
                prototypes.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  href={user ? "/dashboard" : "/signup"}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-500 transition-all"
                >
                  {user ? "Open My Dashboard" : "Create Student Account"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/explore"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3.5 text-sm font-semibold text-slate-200 hover:border-sky-400/50 hover:text-white transition-all"
                >
                  <Compass className="h-4 w-4 text-sky-400" />
                  Explore Projects
                </Link>
                <Link
                  href="/ai-assistant"
                  className="inline-flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-5 py-3.5 text-sm font-semibold text-sky-300 hover:bg-sky-500/20 transition-all"
                >
                  <Sparkles className="h-4 w-4" />
                  Launch AI Assistant
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 max-w-lg">
                <div className="rounded-xl border border-slate-800/90 bg-[#0b142b]/80 p-3.5">
                  <div className="text-2xl font-bold text-white font-mono">
                    {supabaseReady ? counts.projects : "11+"}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {supabaseReady ? "Published Projects" : "Eng. Disciplines"}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800/90 bg-[#0b142b]/80 p-3.5">
                  <div className="text-2xl font-bold text-sky-300 font-mono">
                    {supabaseReady ? counts.students : "5 AI"}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {supabaseReady ? "Student Builders" : "Gemini Workflows"}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800/90 bg-[#0b142b]/80 p-3.5">
                  <div className="text-2xl font-bold text-emerald-300 font-mono">
                    {supabaseReady ? counts.teams : "RLS"}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {supabaseReady ? "Team Assignments" : "Secured Storage"}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Interactive Architecture Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-blue-500/25 bg-[#0b142b]/90 p-6 shadow-2xl shadow-blue-950/50 backdrop-blur space-y-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600/20 text-sky-400 border border-blue-500/30">
                      <Cpu className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">
                        TechVault AI Blueprint
                      </p>
                      <p className="text-xs text-slate-400">
                        Live Semester Project Stack
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                    v1.0 Ready
                  </span>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex items-start gap-3">
                    <Sparkles className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-white">
                        AI Idea &amp; Spec Generator
                      </p>
                      <p className="text-slate-400 mt-0.5">
                        Enter field, difficulty, and interests to get system
                        architecture, BOM/stack, and milestone plans.
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex items-start gap-3">
                    <FolderKanban className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-white">
                        Team Tasks &amp; Join Requests
                      </p>
                      <p className="text-slate-400 mt-0.5">
                        Accept collaborators into project teams, spin up team
                        chat channels, and track deliverables.
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex items-start gap-3">
                    <GitBranch className="h-4 w-4 text-purple-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-white">
                        CAD, PDF &amp; Source Attachments
                      </p>
                      <p className="text-slate-400 mt-0.5">
                        Upload schematics, STL/STEP files, reports, and link
                        GitHub repositories with validated storage rules.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-1 flex items-center justify-between text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-sky-400" />
                    Next.js + Supabase + Gemini
                  </span>
                  <Link
                    href="/upload"
                    className="font-semibold text-sky-400 hover:text-sky-300"
                  >
                    Upload a build →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Engineering Projects */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-sky-400">
              {isLiveCatalog ? "Live Repository" : "Curated Preview"}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-white">
              Featured Engineering Builds
            </h2>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-400 hover:text-sky-300"
          >
            Browse all projects
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              isPreview={!isLiveCatalog}
            />
          ))}
        </div>
      </section>

      {/* Platform Capabilities */}
      <section className="border-t border-blue-500/15 bg-[#040917] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <p className="font-mono text-xs uppercase tracking-widest text-sky-400">
              Complete Platform Architecture
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-white">
              Everything Student Engineering Teams Need
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {modules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.title}
                  className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/75 p-6 hover:border-sky-400/35 transition-colors"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-600/15 text-sky-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-white">
                    {mod.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {mod.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
