"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bot,
  Compass,
  FileText,
  History,
  Lightbulb,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { SupabaseSetupCard } from "@/components/SupabaseSetupCard";
import {
  DIFFICULTY_LEVELS,
  ENGINEERING_CATEGORIES,
  parseTagInput,
} from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { AiInteraction, Profile, Project } from "@/types/database";

type AiTab =
  | "idea_generator"
  | "smart_recommendation"
  | "teammate_matching"
  | "description_generator"
  | "project_reviewer"
  | "assistant_chat";

export default function AiAssistantPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [tab, setTab] = useState<AiTab>("idea_generator");
  const [aiConfigured, setAiConfigured] = useState(true);
  const [history, setHistory] = useState<AiInteraction[]>([]);
  const [myProjects, setMyProjects] = useState<Project[]>([]);
  const [catalogProjects, setCatalogProjects] = useState<
    Record<string, Project>
  >({});
  const [profilesById, setProfilesById] = useState<Record<string, Profile>>({});
  const [authenticated, setAuthenticated] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tab 1: Idea Generator
  const [ideaField, setIdeaField] = useState<string>(ENGINEERING_CATEGORIES[0]);
  const [ideaDifficulty, setIdeaDifficulty] = useState("Intermediate");
  const [ideaInterests, setIdeaInterests] = useState(
    "Edge AI, telemetry, autonomous robotics"
  );
  const [ideaConstraints, setIdeaConstraints] = useState("");
  const [ideasResult, setIdeasResult] = useState<
    Array<{
      title: string;
      tagline: string;
      difficulty: string;
      problemStatement: string;
      architectureOutline: string;
      techStack: string[];
      neededRoles: string[];
      milestones: string[];
      estimatedWeeks: number;
    }>
  >([]);

  // Tab 2: Smart Recommendations
  const [recSkills, setRecSkills] = useState("Python, TypeScript, IoT");
  const [recInterests, setRecInterests] = useState("Robotics, CleanTech");
  const [recGoal, setRecGoal] = useState("Join an active prototype team");
  const [recResult, setRecResult] = useState<{
    summary: string;
    recommendations: Array<{
      projectId: string;
      matchScore: number;
      suggestedRole: string;
      reasons: string[];
    }>;
  } | null>(null);

  // Tab 3: Teammate Matching
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [matchNotes, setMatchNotes] = useState("");
  const [matchResult, setMatchResult] = useState<{
    summary: string;
    matches: Array<{
      userId: string;
      compatibilityScore: number;
      recommendedRole: string;
      matchedSkills: string[];
      gapCoverage: string;
      suggestedOutreach: string;
    }>;
  } | null>(null);

  // Tab 4: Description Generator
  const [descTitle, setDescTitle] = useState("");
  const [descCategory, setDescCategory] = useState<string>(
    ENGINEERING_CATEGORIES[0]
  );
  const [descNotes, setDescNotes] = useState("");
  const [descStack, setDescStack] = useState("");
  const [descResult, setDescResult] = useState<{
    tagline: string;
    description: string;
    problemStatement: string;
    architectureNotes: string;
    suggestedTechStack: string[];
    suggestedRoles: string[];
  } | null>(null);

  // Tab 5: Project Reviewer
  const [revTitle, setRevTitle] = useState("");
  const [revCategory, setRevCategory] = useState<string>(
    ENGINEERING_CATEGORIES[0]
  );
  const [revDesc, setRevDesc] = useState("");
  const [revArch, setRevArch] = useState("");
  const [revStack, setRevStack] = useState("");
  const [revResult, setRevResult] = useState<{
    overallScore: number;
    readinessLevel: string;
    executiveSummary: string;
    strengths: string[];
    technicalGaps: string[];
    actionableImprovements: string[];
    securityAndDocsChecklist: string[];
  } | null>(null);

  // Tab 6: Chat Mentor
  const [chatInput, setChatInput] = useState("");
  const [chatInteractionId, setChatInteractionId] = useState<
    string | undefined
  >(undefined);
  const [chatMessages, setChatMessages] = useState<
    Array<{ role: "user" | "ai"; text: string; steps?: string[] }>
  >([]);

  useEffect(() => {
    if (!configured) return;
    async function loadBootstrap() {
      const [aiRes, myProjRes, allProjRes, collabRes, profileRes] =
        await Promise.all([
          fetch("/api/ai"),
          fetch("/api/projects?mine=true"),
          fetch("/api/projects?limit=40"),
          fetch("/api/collaboration"),
          fetch("/api/profile"),
        ]);

      if (aiRes.ok) {
        const aiData = (await aiRes.json()) as {
          aiConfigured: boolean;
          history: AiInteraction[];
        };
        setAiConfigured(aiData.aiConfigured);
        setHistory(aiData.history ?? []);
      }

      if (profileRes.status === 401) {
        setAuthenticated(false);
      } else if (profileRes.ok) {
        const profData = (await profileRes.json()) as { profile?: Profile };
        if (profData.profile?.skills?.length) {
          setRecSkills(profData.profile.skills.join(", "));
        }
        if (profData.profile?.interests?.length) {
          setRecInterests(profData.profile.interests.join(", "));
        }
      }

      if (myProjRes.ok) {
        const myData = (await myProjRes.json()) as { projects: Project[] };
        const owned = myData.projects ?? [];
        setMyProjects(owned);
        if (owned.length > 0) {
          setSelectedProjectId(owned[0].id);
        }
      }

      if (allProjRes.ok) {
        const allData = (await allProjRes.json()) as { projects: Project[] };
        const map: Record<string, Project> = {};
        for (const p of allData.projects ?? []) map[p.id] = p;
        setCatalogProjects(map);
      }

      if (collabRes.ok) {
        const collabData = (await collabRes.json()) as {
          collaborators?: Profile[];
        };
        const pMap: Record<string, Profile> = {};
        for (const c of collabData.collaborators ?? []) pMap[c.id] = c;
        setProfilesById(pMap);
      }
    }
    loadBootstrap();
  }, [configured]);

  async function invokeAi(payload: Record<string, unknown>) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string; result?: unknown };
      if (!res.ok) {
        if (res.status === 401) setAuthenticated(false);
        setError(data.error ?? "AI request failed.");
        return null;
      }
      const histRes = await fetch("/api/ai");
      if (histRes.ok) {
        const histData = (await histRes.json()) as {
          history: AiInteraction[];
        };
        setHistory(histData.history ?? []);
      }
      return data.result;
    } finally {
      setLoading(false);
    }
  }

  async function handleStartDm(targetUserId: string) {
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
    }
  }

  if (!configured) {
    return (
      <DashboardShell>
        <SupabaseSetupCard feature="TechVault AI Assistant" />
      </DashboardShell>
    );
  }

  const tabs: { key: AiTab; label: string; icon: typeof Sparkles }[] = [
    { key: "idea_generator", label: "Idea Generator", icon: Lightbulb },
    { key: "smart_recommendation", label: "Project Matcher", icon: Compass },
    { key: "teammate_matching", label: "Team Matcher", icon: Users },
    { key: "description_generator", label: "Spec Writer", icon: FileText },
    { key: "project_reviewer", label: "AI Reviewer", icon: ShieldCheck },
    { key: "assistant_chat", label: "Mentor Chat", icon: Bot },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-blue-500/20 bg-gradient-to-r from-[#0d193a] via-[#0b142b] to-[#11173d] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-sky-400">
                Gemini 4 Hydrogen Intelligence
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white">
                TechVault AI Engineering Assistant
              </h1>
            </div>
            <span
              className={`rounded-full border px-3 py-1 font-mono text-xs ${
                aiConfigured
                  ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                  : "border-amber-500/35 bg-amber-500/15 text-amber-200"
              }`}
            >
              {aiConfigured ? "Live Gemini API Active" : "GEMINI_API_KEY Needed"}
            </span>
          </div>
        </div>

        {!authenticated && (
          <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-sky-100">
              Sign in with your student account to run live Gemini AI workflows
              and save your session history.
            </p>
            <Link
              href="/login"
              className="shrink-0 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Log In
            </Link>
          </div>
        )}

        {/* Feature Tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTab(t.key);
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                    : "border border-slate-800 bg-[#0b142b] text-slate-300 hover:border-sky-400/40"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}

        {/* 1. AI Idea Generator */}
        {tab === "idea_generator" && (
          <div className="space-y-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = (await invokeAi({
                  feature: "idea_generator",
                  field: ideaField,
                  difficulty: ideaDifficulty,
                  interests: ideaInterests,
                  constraints: ideaConstraints,
                })) as { ideas?: typeof ideasResult } | null;
                if (res?.ideas) setIdeasResult(res.ideas);
              }}
              className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">
                AI Engineering Idea Generator
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">
                    Engineering Field
                  </label>
                  <select
                    value={ideaField}
                    onChange={(e) => setIdeaField(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  >
                    {ENGINEERING_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">
                    Difficulty Level
                  </label>
                  <select
                    value={ideaDifficulty}
                    onChange={(e) => setIdeaDifficulty(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
                  >
                    {DIFFICULTY_LEVELS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Areas of Interest
                </label>
                <input
                  type="text"
                  required
                  value={ideaInterests}
                  onChange={(e) => setIdeaInterests(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Lab Budget / Semester Constraints (optional)
                </label>
                <input
                  type="text"
                  value={ideaConstraints}
                  onChange={(e) => setIdeaConstraints(e.target.value)}
                  placeholder="e.g. Under $150 hardware budget, 10 weeks, team of 3"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Generate 3 Project Ideas
              </button>
            </form>

            {ideasResult.length > 0 && (
              <div className="grid grid-cols-1 gap-4">
                {ideasResult.map((idea, idx) => {
                  const uploadParams = new URLSearchParams({
                    title: idea.title,
                    tagline: idea.tagline,
                    category: ideaField,
                    difficulty: idea.difficulty,
                    problem: idea.problemStatement,
                    architecture: idea.architectureOutline,
                    stack: idea.techStack.join(", "),
                    roles: idea.neededRoles.join(", "),
                  });
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-sky-500/25 bg-[#0b142b]/90 p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-lg font-bold text-white">
                            {idea.title}
                          </h3>
                          <p className="text-sm text-sky-300">{idea.tagline}</p>
                        </div>
                        <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 font-mono text-xs text-slate-300">
                          {idea.difficulty} • ~{idea.estimatedWeeks}w
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">
                        <strong>Problem:</strong> {idea.problemStatement}
                      </p>
                      <p className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 font-mono text-xs text-slate-200">
                        {idea.architectureOutline}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {idea.techStack.map((t) => (
                          <span
                            key={t}
                            className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-sky-300"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-xs">
                        <span className="text-slate-400">
                          Roles: {idea.neededRoles.join(", ")}
                        </span>
                        <Link
                          href={`/upload?${uploadParams.toString()}`}
                          className="rounded-lg bg-blue-600 px-3.5 py-1.5 font-semibold text-white hover:bg-blue-500"
                        >
                          Use This Blueprint in Upload →
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 2. Smart Project Recommendation */}
        {tab === "smart_recommendation" && (
          <div className="space-y-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = (await invokeAi({
                  feature: "smart_recommendation",
                  skills: parseTagInput(recSkills),
                  interests: recInterests,
                  goal: recGoal,
                })) as typeof recResult;
                if (res) setRecResult(res);
              }}
              className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">
                Smart Project Recommendations
              </h2>
              <p className="text-xs text-slate-400">
                Matches your skills and semester goals against live published
                projects in TechVault.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">
                    Your Skills (comma separated)
                  </label>
                  <input
                    type="text"
                    value={recSkills}
                    onChange={(e) => setRecSkills(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">
                    Interests
                  </label>
                  <input
                    type="text"
                    value={recInterests}
                    onChange={(e) => setRecInterests(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Collaboration Goal
                </label>
                <input
                  type="text"
                  value={recGoal}
                  onChange={(e) => setRecGoal(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Compass className="h-4 w-4" />
                )}
                Find Matching Projects
              </button>
            </form>

            {recResult && (
              <div className="space-y-3">
                <p className="text-sm text-slate-300">{recResult.summary}</p>
                {recResult.recommendations.map((rec) => {
                  const proj = catalogProjects[rec.projectId];
                  return (
                    <div
                      key={rec.projectId}
                      className="rounded-2xl border border-blue-500/20 bg-[#0b142b]/85 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-0.5 font-mono text-xs text-emerald-300">
                            {Math.round(rec.matchScore)}% Match
                          </span>
                          <span className="text-xs text-sky-300 font-medium">
                            Suggested Role: {rec.suggestedRole}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-white">
                          {proj?.title ?? rec.projectId}
                        </h3>
                        <ul className="list-disc pl-4 text-xs text-slate-300 space-y-0.5">
                          {rec.reasons.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </div>
                      <Link
                        href={`/projects/${rec.projectId}`}
                        className="shrink-0 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
                      >
                        View Project →
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 3. AI Teammate Matcher */}
        {tab === "teammate_matching" && (
          <div className="space-y-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!selectedProjectId) {
                  setError("Upload a project first so AI can match teammates to it.");
                  return;
                }
                const res = (await invokeAi({
                  feature: "teammate_matching",
                  project_id: selectedProjectId,
                  extra_notes: matchNotes,
                })) as typeof matchResult;
                if (res) setMatchResult(res);
              }}
              className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">
                AI Teammate Matcher
              </h2>
              {myProjects.length === 0 ? (
                <p className="text-sm text-amber-200">
                  You don&apos;t own a project yet.{" "}
                  <Link href="/upload" className="underline text-sky-300">
                    Upload a project
                  </Link>{" "}
                  to match potential student collaborators.
                </p>
              ) : (
                <>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1.5">
                      Select Your Project
                    </label>
                    <select
                      value={selectedProjectId}
                      onChange={(e) => setSelectedProjectId(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                    >
                      {myProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({p.category})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1.5">
                      Team Preferences / Availability Notes
                    </label>
                    <input
                      type="text"
                      value={matchNotes}
                      onChange={(e) => setMatchNotes(e.target.value)}
                      placeholder="e.g. Need someone comfortable with KiCad PCB layout"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 cursor-pointer"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Users className="h-4 w-4" />
                    )}
                    Match Student Teammates
                  </button>
                </>
              )}
            </form>

            {matchResult && (
              <div className="space-y-3">
                <p className="text-sm text-slate-300">{matchResult.summary}</p>
                {matchResult.matches.map((m) => {
                  const candidate = profilesById[m.userId];
                  return (
                    <div
                      key={m.userId}
                      className="rounded-2xl border border-blue-500/20 bg-[#0b142b]/85 p-5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-white">
                            {candidate?.full_name ?? "Student Engineer"}
                          </h3>
                          <p className="text-xs text-slate-400">
                            {candidate?.university} • {candidate?.major}
                          </p>
                        </div>
                        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 font-mono text-xs text-emerald-300">
                          {Math.round(m.compatibilityScore)}% Fit •{" "}
                          {m.recommendedRole}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{m.gapCoverage}</p>
                      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
                        <strong className="text-sky-300">
                          Suggested Invite:
                        </strong>{" "}
                        {m.suggestedOutreach}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap gap-1">
                          {m.matchedSkills.map((sk) => (
                            <span
                              key={sk}
                              className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-sky-300"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleStartDm(m.userId)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Message Student
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 4. Project Description Generator */}
        {tab === "description_generator" && (
          <div className="space-y-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = (await invokeAi({
                  feature: "description_generator",
                  title: descTitle,
                  category: descCategory,
                  rough_notes: descNotes,
                  tech_stack: parseTagInput(descStack),
                })) as typeof descResult;
                if (res) setDescResult(res);
              }}
              className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">
                Project Description Generator
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={descTitle}
                  onChange={(e) => setDescTitle(e.target.value)}
                  placeholder="Project title"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                />
                <select
                  value={descCategory}
                  onChange={(e) => setDescCategory(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                >
                  {ENGINEERING_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={descStack}
                onChange={(e) => setDescStack(e.target.value)}
                placeholder="Known tools/stack (optional): ESP32, MQTT, Next.js"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
              <textarea
                required
                rows={4}
                value={descNotes}
                onChange={(e) => setDescNotes(e.target.value)}
                placeholder="Paste rough bullet points or short notes about what your system does..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}
                Generate Professional Spec
              </button>
            </form>

            {descResult && (
              <div className="rounded-2xl border border-sky-500/25 bg-[#0b142b]/90 p-6 space-y-3 text-sm text-slate-200">
                <p className="font-bold text-sky-300">{descResult.tagline}</p>
                <p className="whitespace-pre-line">{descResult.description}</p>
                <div className="pt-2 border-t border-slate-800 text-xs space-y-1">
                  <p>
                    <strong>Problem Statement:</strong>{" "}
                    {descResult.problemStatement}
                  </p>
                  <p>
                    <strong>Architecture:</strong>{" "}
                    {descResult.architectureNotes}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. AI Project Reviewer */}
        {tab === "project_reviewer" && (
          <div className="space-y-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = (await invokeAi({
                  feature: "project_reviewer",
                  title: revTitle,
                  category: revCategory,
                  description: revDesc,
                  architecture_notes: revArch,
                  tech_stack: parseTagInput(revStack),
                })) as typeof revResult;
                if (res) setRevResult(res);
              }}
              className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">
                AI Architecture &amp; Project Reviewer
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={revTitle}
                  onChange={(e) => setRevTitle(e.target.value)}
                  placeholder="Project title"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                />
                <select
                  value={revCategory}
                  onChange={(e) => setRevCategory(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                >
                  {ENGINEERING_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                required
                rows={4}
                value={revDesc}
                onChange={(e) => setRevDesc(e.target.value)}
                placeholder="Paste your project description..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={revArch}
                  onChange={(e) => setRevArch(e.target.value)}
                  placeholder="Architecture pipeline notes..."
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                />
                <input
                  type="text"
                  value={revStack}
                  onChange={(e) => setRevStack(e.target.value)}
                  placeholder="Tech stack (comma separated)"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                Run Technical Review
              </button>
            </form>

            {revResult && (
              <div className="rounded-2xl border border-purple-500/30 bg-[#101334]/90 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">
                    Review Verdict: {revResult.readinessLevel}
                  </h3>
                  <span className="rounded-full bg-purple-500/20 px-3 py-1 font-mono text-sm font-bold text-purple-200">
                    {revResult.overallScore}/100
                  </span>
                </div>
                <p className="text-sm text-slate-200">
                  {revResult.executiveSummary}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl border border-emerald-500/20 bg-slate-950/70 p-4">
                    <p className="font-bold text-emerald-300 mb-1.5">
                      Strengths
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {revResult.strengths.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-amber-500/20 bg-slate-950/70 p-4">
                    <p className="font-bold text-amber-300 mb-1.5">
                      Technical Gaps
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {revResult.technicalGaps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-sky-500/20 bg-slate-950/70 p-4">
                    <p className="font-bold text-sky-300 mb-1.5">
                      Recommended Improvements
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {revResult.actionableImprovements.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-purple-500/20 bg-slate-950/70 p-4">
                    <p className="font-bold text-purple-300 mb-1.5">
                      Security &amp; Documentation Checklist
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300">
                      {revResult.securityAndDocsChecklist.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 6. Stateful AI Mentor Chat */}
        {tab === "assistant_chat" && (
          <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">
              Engineering Mentor Chat
            </h2>
            <div className="min-h-[260px] max-h-[420px] overflow-y-auto space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              {chatMessages.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Ask anything about sensor selection, PCB tolerances, database
                  schema design, or sprint planning.
                </p>
              ) : (
                chatMessages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl p-3.5 text-sm ${
                      m.role === "user"
                        ? "ml-8 bg-blue-600/25 border border-blue-500/30 text-white"
                        : "mr-8 bg-slate-900 border border-slate-800 text-slate-200"
                    }`}
                  >
                    <p className="whitespace-pre-line">{m.text}</p>
                    {m.steps && m.steps.length > 0 && (
                      <ul className="mt-2 list-disc pl-4 text-xs text-sky-300 space-y-0.5">
                        {m.steps.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                const msg = chatInput.trim();
                setChatInput("");
                setChatMessages((prev) => [...prev, { role: "user", text: msg }]);
                const res = (await invokeAi({
                  feature: "assistant_chat",
                  message: msg,
                  previous_interaction_id: chatInteractionId,
                })) as {
                  reply: string;
                  interactionId?: string;
                  suggestedNextSteps?: string[];
                } | null;
                if (res) {
                  if (res.interactionId) {
                    setChatInteractionId(res.interactionId);
                  }
                  setChatMessages((prev) => [
                    ...prev,
                    {
                      role: "ai",
                      text: res.reply,
                      steps: res.suggestedNextSteps,
                    },
                  ]);
                }
              }}
              className="flex gap-2.5"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask your engineering mentor..."
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Send
              </button>
            </form>
          </div>
        )}

        {/* Saved AI History */}
        {history.length > 0 && (
          <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/70 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <History className="h-4 w-4 text-sky-400" />
              Recent AI Activity Log
            </h3>
            <div className="divide-y divide-slate-800/80 text-xs">
              {history.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-sky-300 uppercase text-[10px]">
                      {item.feature_type}
                    </span>
                    <p className="text-slate-200 truncate">
                      {item.prompt_summary}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-slate-500">
                    {item.model_used}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
