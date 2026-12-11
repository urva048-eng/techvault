"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  Loader2,
  MessageSquare,
  Save,
  Upload,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { SupabaseSetupCard } from "@/components/SupabaseSetupCard";
import {
  ACADEMIC_YEARS,
  AVAILABILITY_OPTIONS,
  ENGINEERING_CATEGORIES,
  parseTagInput,
} from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { AvailabilityStatus, Profile, Project } from "@/types/database";

interface CollaborationEntry {
  role: string;
  joined_at: string;
  project: Pick<
    Project,
    "id" | "title" | "category" | "stage" | "status" | "saves_count"
  > | null;
}

function ProfileInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const targetUserId = searchParams.get("userId");
  const initialSettingsTab = searchParams.get("tab") === "settings";
  const configured = isSupabaseConfigured();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [collaborations, setCollaborations] = useState<CollaborationEntry[]>(
    []
  );
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [editing, setEditing] = useState(initialSettingsTab);
  const [loading, setLoading] = useState(configured);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [university, setUniversity] = useState("");
  const [major, setMajor] = useState<string>(ENGINEERING_CATEGORIES[0]);
  const [academicYear, setAcademicYear] = useState("Undergraduate");
  const [availability, setAvailability] = useState<AvailabilityStatus>(
    "Open to Collaborate"
  );
  const [bio, setBio] = useState("");
  const [skillsInput, setSkillsInput] = useState("");
  const [interestsInput, setInterestsInput] = useState("");
  const [achievementsInput, setAchievementsInput] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");

  useEffect(() => {
    setEditing(initialSettingsTab);
  }, [initialSettingsTab]);

  const loadProfile = useCallback(async () => {
    if (!configured) return;
    setLoading(true);
    try {
      const url = targetUserId
        ? `/api/profile?userId=${encodeURIComponent(targetUserId)}`
        : "/api/profile";
      const res = await fetch(url);
      if (!res.ok) {
        setProfile(null);
        return;
      }
      const data = (await res.json()) as {
        profile: Profile | null;
        projects: Project[];
        collaborations: CollaborationEntry[];
      };

      setProfile(data.profile);
      setProjects(data.projects ?? []);
      setCollaborations(data.collaborations ?? []);
      setIsOwnProfile(!targetUserId);

      if (data.profile) {
        setFullName(data.profile.full_name ?? "");
        setUsername(data.profile.username ?? "");
        setUniversity(data.profile.university ?? "");
        setMajor(data.profile.major ?? ENGINEERING_CATEGORIES[0]);
        setAcademicYear(data.profile.academic_year ?? "Undergraduate");
        setAvailability(data.profile.availability ?? "Open to Collaborate");
        setBio(data.profile.bio ?? "");
        setSkillsInput((data.profile.skills ?? []).join(", "));
        setInterestsInput((data.profile.interests ?? []).join(", "));
        setAchievementsInput((data.profile.achievements ?? []).join(", "));
        setGithubUrl(data.profile.github_url ?? "");
        setLinkedinUrl(data.profile.linkedin_url ?? "");
        setPortfolioUrl(data.profile.portfolio_url ?? "");
      }
    } finally {
      setLoading(false);
    }
  }, [configured, targetUserId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          username: username.trim() || null,
          university: university.trim(),
          major,
          academic_year: academicYear,
          availability,
          bio: bio.trim(),
          skills: parseTagInput(skillsInput),
          interests: parseTagInput(interestsInput),
          achievements: parseTagInput(achievementsInput),
          github_url: githubUrl.trim() || null,
          linkedin_url: linkedinUrl.trim() || null,
          portfolio_url: portfolioUrl.trim() || null,
        }),
      });
      const data = (await res.json()) as { profile?: Profile; error?: string };
      if (!res.ok || !data.profile) {
        setError(data.error ?? "Failed to update profile.");
        return;
      }
      setProfile(data.profile);
      setStatusMsg("Profile saved to Supabase.");
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    const fd = new FormData();
    fd.append("avatar", file);
    const res = await fetch("/api/profile", { method: "POST", body: fd });
    const data = (await res.json()) as { profile?: Profile; error?: string };
    if (!res.ok || !data.profile) {
      setError(data.error ?? "Avatar upload failed.");
      return;
    }
    setProfile(data.profile);
    setStatusMsg("Profile photo updated.");
  }

  async function handleMessageStudent() {
    if (!profile) return;
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "open_direct",
        target_user_id: profile.id,
      }),
    });
    const data = (await res.json()) as { conversationId?: string };
    if (res.ok && data.conversationId) {
      router.push(`/messages?conversationId=${data.conversationId}`);
    } else {
      router.push("/login");
    }
  }

  if (!configured) {
    return <SupabaseSetupCard feature="Student Portfolio" />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
        <span>Loading engineering portfolio...</span>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="rounded-2xl border border-blue-500/20 bg-[#0b142b]/85 p-8 text-center space-y-3">
        <p className="text-lg font-bold text-white">
          Sign in to view and edit your Student Portfolio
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-blue-500/20 bg-[#0b142b]/90 p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 rounded-2xl border border-sky-400/30 bg-blue-600/20 overflow-hidden flex items-center justify-center text-2xl font-bold text-sky-300">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name}
                className="h-full w-full object-cover"
              />
            ) : (
              (profile.full_name || "S").charAt(0).toUpperCase()
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-white">
                {profile.full_name || "Engineering Student"}
              </h1>
              {profile.is_verified && (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              )}
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs text-emerald-300">
                {profile.availability}
              </span>
            </div>
            <p className="text-sm text-slate-300 mt-0.5">
              {profile.university || "University Student"} • {profile.major} (
              {profile.academic_year})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOwnProfile ? (
            <>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400/40">
                <Upload className="h-3.5 w-3.5" />
                Photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setEditing((prev) => !prev)}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                {editing ? "Close Settings" : "Edit Profile"}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleMessageStudent}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
            >
              <MessageSquare className="h-4 w-4" />
              Message Student
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {editing && isOwnProfile && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-blue-500/20 bg-[#0b142b]/85 p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-white">
            Profile &amp; Portfolio Settings
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Username Handle
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                University
              </label>
              <input
                type="text"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Availability Status
              </label>
              <select
                value={availability}
                onChange={(e) =>
                  setAvailability(e.target.value as AvailabilityStatus)
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Major</label>
              <select
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                {ENGINEERING_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Academic Year
              </label>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                {ACADEMIC_YEARS.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Technical Skills (comma separated)
              </label>
              <input
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Engineering Interests (comma separated)
              </label>
              <input
                type="text"
                value={interestsInput}
                onChange={(e) => setInterestsInput(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Achievements / Awards (comma separated)
              </label>
              <input
                type="text"
                value={achievementsInput}
                onChange={(e) => setAchievementsInput(e.target.value)}
                placeholder="Dean's List 2026, Hackathon Winner"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="GitHub URL (https://github.com/...)"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="LinkedIn URL"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="Personal Portfolio URL"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      )}

      {/* Portfolio Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-5">
          <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">About</h2>
            <p className="text-xs leading-relaxed text-slate-300">
              {profile.bio || "No engineering bio added yet."}
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs">
              {profile.github_url && (
                <a
                  href={profile.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                >
                  GitHub <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {profile.linkedin_url && (
                <a
                  href={profile.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                >
                  LinkedIn <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {profile.portfolio_url && (
                <a
                  href={profile.portfolio_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                >
                  Website <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">Skills &amp; Interests</h2>
            <div className="flex flex-wrap gap-1.5">
              {(profile.skills ?? []).map((skill) => (
                <span
                  key={skill}
                  className="rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1 font-mono text-[11px] text-sky-300"
                >
                  {skill}
                </span>
              ))}
              {(profile.interests ?? []).map((interest) => (
                <span
                  key={interest}
                  className="rounded-md border border-purple-500/25 bg-purple-500/10 px-2.5 py-1 text-[11px] text-purple-200"
                >
                  {interest}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-5 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Award className="h-4 w-4 text-amber-400" />
              Achievements
            </h2>
            {profile.achievements?.length ? (
              <ul className="space-y-1.5 text-xs text-slate-300">
                {profile.achievements.map((ach, i) => (
                  <li key={i}>• {ach}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-400">
                Add hackathon awards or lab honors in Edit Profile.
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <FolderGit2 className="h-4 w-4 text-sky-400" />
              Uploaded Projects ({projects.length})
            </h2>
            {projects.length === 0 ? (
              <p className="text-xs text-slate-400">
                No uploaded projects yet.
              </p>
            ) : (
              <div className="space-y-3">
                {projects.map((proj) => (
                  <Link
                    key={proj.id}
                    href={`/projects/${proj.id}`}
                    className="block rounded-xl border border-slate-800 bg-slate-950/70 p-4 hover:border-sky-400/40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{proj.title}</span>
                      <span className="font-mono text-[11px] text-sky-300">
                        {proj.stage} • {proj.difficulty}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {proj.tagline}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-4">
            <h2 className="text-base font-bold text-white">
              Collaboration History ({collaborations.length})
            </h2>
            {collaborations.length === 0 ? (
              <p className="text-xs text-slate-400">
                No team collaborations recorded yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {collaborations.map(
                  (col, idx) =>
                    col.project && (
                      <Link
                        key={`${col.project.id}-${idx}`}
                        href={`/projects/${col.project.id}`}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs hover:border-sky-400/40"
                      >
                        <div>
                          <span className="font-semibold text-white">
                            {col.project.title}
                          </span>
                          <span className="text-slate-400">
                            {" "}
                            • Role:{" "}
                            <span className="text-sky-300">{col.role}</span>
                          </span>
                        </div>
                        <span className="text-slate-500">
                          {new Date(col.joined_at).toLocaleDateString()}
                        </span>
                      </Link>
                    )
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <DashboardShell>
      <Suspense fallback={<div className="h-80 rounded-2xl bg-[#0b142b]/60 animate-pulse" />}>
        <ProfileInner />
      </Suspense>
    </DashboardShell>
  );
}
