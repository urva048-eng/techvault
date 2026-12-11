"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  FileUp,
  Loader2,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { SupabaseSetupCard } from "@/components/SupabaseSetupCard";
import {
  DIFFICULTY_LEVELS,
  ENGINEERING_CATEGORIES,
  PROJECT_STAGES,
  PROJECT_STATUSES,
  formatBytes,
  parseTagInput,
  validateProjectFile,
} from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { DifficultyLevel, ProjectStage, ProjectStatus } from "@/types/database";

interface QueuedFile {
  file: File;
  description: string;
}

function UploadFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const configured = isSupabaseConfigured();

  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [category, setCategory] = useState<string>(ENGINEERING_CATEGORIES[0]);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("Intermediate");
  const [stage, setStage] = useState<ProjectStage>("Prototype");
  const [status, setStatus] = useState<ProjectStatus>("Looking for Team");
  const [techStackInput, setTechStackInput] = useState("");
  const [rolesInput, setRolesInput] = useState("");
  const [problemStatement, setProblemStatement] = useState("");
  const [description, setDescription] = useState("");
  const [architectureNotes, setArchitectureNotes] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [permissionConfirmed, setPermissionConfirmed] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<string | null>(null);

  // Pre-fill from AI Idea Generator if navigated from /ai-assistant
  useEffect(() => {
    const preTitle = searchParams.get("title");
    const preTagline = searchParams.get("tagline");
    const preCategory = searchParams.get("category");
    const preDiff = searchParams.get("difficulty");
    const preProblem = searchParams.get("problem");
    const preArch = searchParams.get("architecture");
    const preStack = searchParams.get("stack");
    const preRoles = searchParams.get("roles");

    if (preTitle) setTitle(preTitle);
    if (preTagline) setTagline(preTagline);
    if (preCategory) setCategory(preCategory);
    if (
      preDiff &&
      DIFFICULTY_LEVELS.includes(preDiff as DifficultyLevel)
    ) {
      setDifficulty(preDiff as DifficultyLevel);
    }
    if (preProblem) setProblemStatement(preProblem);
    if (preArch) setArchitectureNotes(preArch);
    if (preStack) setTechStackInput(preStack);
    if (preRoles) setRolesInput(preRoles);
  }, [searchParams]);

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const picked = Array.from(e.target.files ?? []);
    const valid: QueuedFile[] = [];

    for (const file of picked) {
      const err = validateProjectFile(file);
      if (err) {
        setError(err);
        continue;
      }
      valid.push({ file, description: "" });
    }

    setQueuedFiles((prev) => [...prev, ...valid].slice(0, 8));
    e.target.value = "";
  }

  async function handleGenerateWithAi() {
    setError(null);
    setAiStatus(null);
    if (title.trim().length < 3 || description.trim().length < 10) {
      setError(
        "Enter at least a project title and brief rough notes in Description (10+ chars) so Gemini AI can expand it."
      );
      return;
    }

    setAiLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          feature: "description_generator",
          title: title.trim(),
          category,
          difficulty,
          rough_notes: description.trim(),
          tech_stack: parseTagInput(techStackInput),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        result?: {
          tagline: string;
          description: string;
          problemStatement: string;
          architectureNotes: string;
          suggestedTechStack: string[];
          suggestedRoles: string[];
        };
      };
      if (!res.ok || !data.result) {
        setError(data.error ?? "Failed to generate description with AI.");
        return;
      }

      setTagline(data.result.tagline);
      setDescription(data.result.description);
      setProblemStatement(data.result.problemStatement);
      setArchitectureNotes(data.result.architectureNotes);
      if (!techStackInput.trim() && data.result.suggestedTechStack.length > 0) {
        setTechStackInput(data.result.suggestedTechStack.join(", "));
      }
      if (!rolesInput.trim() && data.result.suggestedRoles.length > 0) {
        setRolesInput(data.result.suggestedRoles.join(", "));
      }
      setAiStatus("Project specification polished by Gemini AI.");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!permissionConfirmed) {
      setError(
        "Please confirm that you have permission to share the project code and files."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          tagline: tagline.trim(),
          description: description.trim(),
          problem_statement: problemStatement.trim(),
          architecture_notes: architectureNotes.trim(),
          category,
          difficulty,
          stage,
          status,
          tech_stack: parseTagInput(techStackInput),
          looking_for_roles: parseTagInput(rolesInput),
          repo_url: repoUrl.trim() || null,
          demo_url: demoUrl.trim() || null,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        project?: { id: string };
      };

      if (!res.ok || !data.project) {
        setError(data.error ?? "Failed to publish project.");
        return;
      }

      const projectId = data.project.id;
      let coverAssigned = false;

      for (const item of queuedFiles) {
        const fd = new FormData();
        fd.append("file", item.file);
        fd.append("description", item.description);
        if (!coverAssigned && item.file.type.startsWith("image/")) {
          fd.append("setAsCover", "true");
          coverAssigned = true;
        }
        await fetch(`/api/projects/${projectId}/files`, {
          method: "POST",
          body: fd,
        });
      }

      router.push(`/projects/${projectId}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  if (!configured) {
    return <SupabaseSetupCard feature="Project Publishing" />;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-blue-500/20 bg-[#0b142b]/85 p-6">
        <p className="font-mono text-xs uppercase tracking-widest text-sky-400">
          Publish Engineering Build
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white">
          Upload a New Project to TechVault
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Share schematics, PDFs, code repositories, and recruit teammates. Use
          Gemini AI to polish rough notes into structured technical docs.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-6"
      >
        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}
        {aiStatus && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
            {aiStatus}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Project Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Autonomous Campus Delivery Rover"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              One-Line Tagline *
            </label>
            <input
              type="text"
              required
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="LiDAR SLAM rover built on ROS2 Humble and Jetson Orin."
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Engineering Field *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
            >
              {ENGINEERING_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Difficulty Level
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
            >
              {DIFFICULTY_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Current Stage
            </label>
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value as ProjectStage)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
            >
              {PROJECT_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Recruitment Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
            >
              {PROJECT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Technologies &amp; Hardware Stack (comma separated)
            </label>
            <input
              type="text"
              value={techStackInput}
              onChange={(e) => setTechStackInput(e.target.value)}
              placeholder="ROS2, Python, STM32, KiCad, React"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Teammate Roles Needed (comma separated)
            </label>
            <input
              type="text"
              value={rolesInput}
              onChange={(e) => setRolesInput(e.target.value)}
              placeholder="Embedded Firmware Engineer, CAD Designer"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="block text-xs font-medium text-slate-300">
              Project Description (or rough notes for AI expansion) *
            </label>
            <button
              type="button"
              onClick={handleGenerateWithAi}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 cursor-pointer"
            >
              {aiLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Polish Spec with Gemini AI
            </button>
          </div>
          <textarea
            required
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe how your project works, engineering goals, sensors/modules, and key deliverables..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Problem Statement
            </label>
            <textarea
              rows={3}
              value={problemStatement}
              onChange={(e) => setProblemStatement(e.target.value)}
              placeholder="What engineering bottleneck or real-world problem does this solve?"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              System Architecture &amp; Pipeline Notes
            </label>
            <textarea
              rows={3}
              value={architectureNotes}
              onChange={(e) => setArchitectureNotes(e.target.value)}
              placeholder="Sensors -> Microcontroller -> Telemetry Bus -> Web Dashboard..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              GitHub / Source Code Repository URL
            </label>
            <input
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/username/project-repo"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Live Demo / Video Walkthrough URL
            </label>
            <input
              type="url"
              value={demoUrl}
              onChange={(e) => setDemoUrl(e.target.value)}
              placeholder="https://demo.vercel.app"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
        </div>

        {/* File Uploads */}
        <div className="rounded-xl border border-dashed border-blue-500/35 bg-slate-950/60 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-white flex items-center gap-2">
                <FileUp className="h-4 w-4 text-sky-400" />
                Attach Cover Images, PDFs, Schematics, or CAD Files
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Max 10 MB per file. First attached image becomes the project
                cover thumbnail.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400/50">
              <span>Select Files</span>
              <input
                type="file"
                multiple
                onChange={handleFilePick}
                className="hidden"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.zip,.md,.txt,.csv,.json,.stl,.step,.stp,.py,.ts,.tsx,.cpp,.c,.h,.ino"
              />
            </label>
          </div>

          {queuedFiles.length > 0 && (
            <div className="space-y-2 pt-2">
              {queuedFiles.map((item, idx) => (
                <div
                  key={`${item.file.name}-${idx}`}
                  className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs"
                >
                  <span className="font-mono text-sky-300 truncate flex-1">
                    {item.file.name} ({formatBytes(item.file.size)})
                  </span>
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => {
                      const val = e.target.value;
                      setQueuedFiles((prev) =>
                        prev.map((q, i) =>
                          i === idx ? { ...q, description: val } : q
                        )
                      );
                    }}
                    placeholder="Optional caption (e.g. PCB Schematic v2)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white sm:w-64"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-red-300 hover:text-red-200 p-1"
                    aria-label="Remove file"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Security / Open-source permission confirmation */}
        <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={permissionConfirmed}
            onChange={(e) => setPermissionConfirmed(e.target.checked)}
            className="mt-0.5 rounded border-slate-600 bg-slate-900 text-blue-500"
          />
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            I confirm that I have permission to publish all uploaded source
            code, schematics, and documentation as an educational/open-source
            engineering project.
          </span>
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Rocket className="h-4 w-4" />
            )}
            {submitting ? "Publishing Project..." : "Publish Project"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function UploadPage() {
  return (
    <DashboardShell>
      <Suspense fallback={<div className="h-80 rounded-2xl bg-[#0b142b]/60 animate-pulse" />}>
        <UploadFormInner />
      </Suspense>
    </DashboardShell>
  );
}
