"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Compass,
  Filter,
  Loader2,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { ProjectCard } from "@/components/ProjectCard";
import {
  DIFFICULTY_LEVELS,
  ENGINEERING_CATEGORIES,
  PROJECT_STAGES,
  PROJECT_STATUSES,
} from "@/lib/constants";
import { CURATED_SHOWCASE_PROJECTS } from "@/lib/samples";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { ProjectWithOwner } from "@/types/database";

export default function ExplorePage() {
  const configured = isSupabaseConfigured();

  const [projects, setProjects] = useState<ProjectWithOwner[]>([]);
  const [loading, setLoading] = useState(configured);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [difficulty, setDifficulty] = useState("All");
  const [stage, setStage] = useState("All");
  const [status, setStatus] = useState("All");
  const [sort, setSort] = useState("newest");
  const [usingPreview, setUsingPreview] = useState(!configured);

  useEffect(() => {
    if (!configured) {
      setProjects(CURATED_SHOWCASE_PROJECTS);
      setUsingPreview(true);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    async function loadProjects() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (category !== "All") params.set("category", category);
        if (difficulty !== "All") params.set("difficulty", difficulty);
        if (stage !== "All") params.set("stage", stage);
        if (status !== "All") params.set("status", status);
        params.set("sort", sort);

        const res = await fetch(`/api/projects?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          setProjects([]);
          return;
        }
        const data = (await res.json()) as { projects: ProjectWithOwner[] };
        setProjects(data.projects ?? []);
        setUsingPreview(false);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setProjects([]);
        }
      } finally {
        setLoading(false);
      }
    }

    const timer = setTimeout(loadProjects, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [configured, query, category, difficulty, stage, status, sort]);

  const filteredPreview = usingPreview
    ? CURATED_SHOWCASE_PROJECTS.filter((p) => {
        if (category !== "All" && p.category !== category) return false;
        if (difficulty !== "All" && p.difficulty !== difficulty) return false;
        if (stage !== "All" && p.stage !== stage) return false;
        if (status !== "All" && p.status !== status) return false;
        if (query.trim()) {
          const hay = [p.title, p.tagline, p.category, ...p.tech_stack]
            .join(" ")
            .toLowerCase();
          return hay.includes(query.trim().toLowerCase());
        }
        return true;
      })
    : projects;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-sky-400">
            <Compass className="h-4 w-4" />
            <span>Open-Source Project Catalog</span>
          </div>
          <h1 className="mt-1 text-3xl font-bold text-white">
            Explore Engineering Projects
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Discover student prototypes, research builds, and teams recruiting
            engineers across hardware and software.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/ai-assistant"
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-sm font-semibold text-sky-300 hover:bg-sky-500/20"
          >
            <Sparkles className="h-4 w-4" />
            AI Recommendations
          </Link>
          <Link
            href="/upload"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
          >
            <Plus className="h-4 w-4" />
            Share Project
          </Link>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-5 space-y-4">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by project title, technology (e.g. ROS2, STM32, PyTorch), role, or university..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 pl-10 pr-4 py-3 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
              Engineering Field
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="All">All Fields</option>
              {ENGINEERING_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
              Difficulty
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="All">All Levels</option>
              {DIFFICULTY_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
              Build Stage
            </label>
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="All">All Stages</option>
              {PROJECT_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
              Team Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              {PROJECT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
              Sort Order
            </label>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="newest">Recently Uploaded</option>
              <option value="trending">Trending (Most Saved)</option>
              <option value="featured">Featured First</option>
            </select>
          </div>
        </div>
      </div>

      {usingPreview && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-center gap-2">
          <Filter className="h-4 w-4 shrink-0" />
          <span>
            Showing curated sample showcase cards because Supabase is not
            connected yet. Configure <code className="font-mono">.env.local</code>{" "}
            to store and query live student projects.
          </span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
          <span className="text-sm">Querying TechVault catalog...</span>
        </div>
      ) : filteredPreview.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0b142b]/70 p-12 text-center space-y-3">
          <p className="text-base font-semibold text-white">
            No matching engineering projects found
          </p>
          <p className="text-sm text-slate-400">
            Try clearing some filters or be the first student to publish in this
            category.
          </p>
          <Link
            href="/upload"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
          >
            <Plus className="h-4 w-4" />
            Upload Project
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPreview.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              isPreview={usingPreview}
            />
          ))}
        </div>
      )}
    </div>
  );
}
