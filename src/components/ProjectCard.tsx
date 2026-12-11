"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Cpu,
  ExternalLink,
  GitBranch,
  Users,
} from "lucide-react";
import type { ProjectWithOwner } from "@/types/database";

interface ProjectCardProps {
  project: ProjectWithOwner;
  isPreview?: boolean;
  onSaveToggle?: (projectId: string, saved: boolean, savesCount: number) => void;
}

const DIFFICULTY_STYLES: Record<string, string> = {
  Beginner: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Intermediate: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  Advanced: "bg-amber-500/15 text-amber-300 border-amber-500/30",
};

const STATUS_STYLES: Record<string, string> = {
  "Looking for Team": "bg-blue-500/15 text-blue-300 border-blue-500/30",
  Active: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Completed: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  Archived: "bg-slate-700/40 text-slate-300 border-slate-600/40",
};

export function ProjectCard({
  project,
  isPreview = false,
  onSaveToggle,
}: ProjectCardProps) {
  const [saved, setSaved] = useState(Boolean(project.is_saved));
  const [savesCount, setSavesCount] = useState(project.saves_count ?? 0);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (isPreview || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/save`, {
        method: "POST",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          saved: boolean;
          saves_count: number;
        };
        setSaved(data.saved);
        setSavesCount(data.saves_count);
        onSaveToggle?.(project.id, data.saved, data.saves_count);
      }
    } finally {
      setSaving(false);
    }
  }

  const targetHref = isPreview ? "/explore" : `/projects/${project.id}`;
  const visibleStack = (project.tech_stack ?? []).slice(0, 4);
  const remainingStack = Math.max(0, (project.tech_stack ?? []).length - 4);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 transition-all hover:border-sky-400/40 hover:shadow-xl hover:shadow-blue-950/50">
      <div className="relative h-36 w-full overflow-hidden border-b border-slate-800/80 bg-gradient-to-br from-[#0e1c40] via-[#0a132c] to-[#082246]">
        {project.cover_image_url ? (
          <img
            src={project.cover_image_url}
            alt={project.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="bg-blueprint-grid flex h-full w-full items-center justify-between px-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/10 text-sky-300">
              <Cpu className="h-6 w-6" />
            </div>
            <span className="rounded-full border border-slate-700/80 bg-slate-950/60 px-2.5 py-1 font-mono text-[11px] text-slate-300">
              {project.stage}
            </span>
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-slate-700/70 bg-slate-950/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 backdrop-blur">
            {project.category}
          </span>
          {project.is_featured && (
            <span className="rounded-full border border-sky-400/40 bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-200">
              Featured
            </span>
          )}
        </div>

        {!isPreview && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            aria-label={saved ? "Remove bookmark" : "Bookmark project"}
            className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium backdrop-blur transition-colors cursor-pointer ${
              saved
                ? "border-sky-400/50 bg-sky-500/25 text-sky-200"
                : "border-slate-700/80 bg-slate-950/75 text-slate-300 hover:border-sky-400/40 hover:text-white"
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${saved ? "fill-current" : ""}`} />
            <span>{savesCount}</span>
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
          <span
            className={`rounded-md border px-2 py-0.5 ${
              DIFFICULTY_STYLES[project.difficulty] ?? DIFFICULTY_STYLES.Intermediate
            }`}
          >
            {project.difficulty}
          </span>
          <span
            className={`rounded-md border px-2 py-0.5 ${
              STATUS_STYLES[project.status] ?? STATUS_STYLES.Active
            }`}
          >
            {project.status}
          </span>
        </div>

        <Link href={targetHref} className="mt-3 block">
          <h3 className="text-lg font-bold text-white group-hover:text-sky-300 transition-colors line-clamp-1">
            {project.title}
          </h3>
        </Link>

        <p className="mt-1.5 text-sm leading-relaxed text-slate-300 line-clamp-2">
          {project.tagline || project.description}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {visibleStack.map((tech) => (
            <span
              key={tech}
              className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-0.5 font-mono text-[11px] text-sky-300/90"
            >
              {tech}
            </span>
          ))}
          {remainingStack > 0 && (
            <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-0.5 font-mono text-[11px] text-slate-400">
              +{remainingStack}
            </span>
          )}
        </div>

        {project.looking_for_roles && project.looking_for_roles.length > 0 && (
          <p className="mt-3 text-xs text-slate-400 line-clamp-1">
            <span className="text-slate-500">Seeking:</span>{" "}
            {project.looking_for_roles.join(", ")}
          </p>
        )}

        <div className="mt-auto pt-4 flex items-center justify-between border-t border-slate-800/80 text-xs text-slate-400">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600/25 font-semibold text-sky-300">
              {(project.owner?.full_name || "S").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-200">
                {project.owner?.full_name || "Engineering Lead"}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {project.owner?.university || project.owner?.major || "University Lab"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span
              className="inline-flex items-center gap-1 text-slate-300"
              title="Team members"
            >
              <Users className="h-3.5 w-3.5 text-sky-400" />
              {project.members_count ?? 1}
            </span>
            {project.repo_url && (
              <a
                href={project.repo_url}
                target="_blank"
                rel="noopener noreferrer"
                title="Open repository"
                className="text-slate-400 hover:text-sky-300"
              >
                <GitBranch className="h-3.5 w-3.5" />
              </a>
            )}
            <Link
              href={targetHref}
              className="inline-flex items-center gap-1 font-semibold text-sky-400 hover:text-sky-300"
            >
              {isPreview ? "Explore" : "Open"}
              {isPreview ? (
                <ExternalLink className="h-3 w-3" />
              ) : (
                <ArrowUpRight className="h-3.5 w-3.5" />
              )}
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
