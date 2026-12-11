"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  FileText,
  FileUp,
  Flag,
  GitBranch,
  Kanban,
  Loader2,
  MessageCircle,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { SupabaseSetupCard } from "@/components/SupabaseSetupCard";
import {
  PROJECT_STATUSES,
  REPORT_REASONS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  formatBytes,
  validateProjectFile,
} from "@/lib/constants";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type {
  CollaborationRequest,
  ProjectComment,
  ProjectFile,
  ProjectMember,
  ProjectTask,
  ProjectWithOwner,
  TaskPriority,
  TaskStatus,
} from "@/types/database";

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [project, setProject] = useState<ProjectWithOwner | null>(null);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [comments, setComments] = useState<ProjectComment[]>([]);
  const [myRequest, setMyRequest] = useState<CollaborationRequest | null>(null);
  const [tasks, setTasks] = useState<ProjectTask[]>([]);

  const [loading, setLoading] = useState(configured);
  const [activeTab, setActiveTab] = useState<
    "overview" | "team" | "tasks" | "discussion"
  >("overview");
  const [error, setError] = useState<string | null>(null);

  // Join Request form
  const [desiredRole, setDesiredRole] = useState("Collaborator");
  const [joinMessage, setJoinMessage] = useState("");
  const [joining, setJoining] = useState(false);

  // File upload
  const [uploadingFile, setUploadingFile] = useState(false);

  // Comment
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);

  // Task creation
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskAssignee, setTaskAssignee] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("medium");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [creatingTask, setCreatingTask] = useState(false);

  // Report modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState("");
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  // Quick AI Review
  const [reviewLoading, setReviewLoading] = useState(false);
  const [aiReview, setAiReview] = useState<{
    overallScore: number;
    readinessLevel: string;
    executiveSummary: string;
    strengths: string[];
    technicalGaps: string[];
    actionableImprovements: string[];
  } | null>(null);

  const loadProject = useCallback(async () => {
    if (!configured || !id) return;
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      let uid: string | null = null;
      if (supabase) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        uid = user?.id ?? null;
        setCurrentUserId(uid);
      }

      const res = await fetch(`/api/projects/${id}`);
      if (!res.ok) {
        setError("Project not found or unavailable.");
        return;
      }

      const data = (await res.json()) as {
        project: ProjectWithOwner;
        files: ProjectFile[];
        members: ProjectMember[];
        comments: ProjectComment[];
        myRequest: CollaborationRequest | null;
      };

      setProject(data.project);
      setFiles(data.files ?? []);
      setMembers(data.members ?? []);
      setComments(data.comments ?? []);
      setMyRequest(data.myRequest ?? null);

      if (data.project.looking_for_roles?.length > 0) {
        setDesiredRole(data.project.looking_for_roles[0]);
      }

      const isTeam =
        uid &&
        (data.project.owner_id === uid ||
          (data.members ?? []).some((m) => m.user_id === uid));

      if (isTeam) {
        const taskRes = await fetch(`/api/projects/${id}/tasks`);
        if (taskRes.ok) {
          const taskData = (await taskRes.json()) as { tasks: ProjectTask[] };
          setTasks(taskData.tasks ?? []);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [configured, id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const isOwner = Boolean(
    currentUserId && project && project.owner_id === currentUserId
  );
  const isMember = Boolean(
    currentUserId &&
      (isOwner || members.some((m) => m.user_id === currentUserId))
  );

  async function handleSaveToggle() {
    if (!project) return;
    const res = await fetch(`/api/projects/${project.id}/save`, {
      method: "POST",
    });
    if (res.ok) {
      const data = (await res.json()) as {
        saved: boolean;
        saves_count: number;
      };
      setProject({
        ...project,
        is_saved: data.saved,
        saves_count: data.saves_count,
      });
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !project) return;
    const err = validateProjectFile(file);
    if (err) {
      setError(err);
      return;
    }

    setUploadingFile(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/projects/${project.id}/files`, {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as {
        file?: ProjectFile;
        error?: string;
      };
      if (!res.ok || !data.file) {
        setError(data.error ?? "File upload failed.");
        return;
      }
      setFiles((prev) => [data.file!, ...prev]);
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleDeleteFile(fileId: string) {
    if (!project) return;
    const res = await fetch(
      `/api/projects/${project.id}/files?fileId=${fileId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
    }
  }

  async function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!project) return;
    setJoining(true);
    setError(null);
    try {
      const res = await fetch("/api/collaboration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: project.id,
          desired_role: desiredRole.trim(),
          message: joinMessage.trim(),
        }),
      });
      const data = (await res.json()) as {
        request?: CollaborationRequest;
        error?: string;
      };
      if (!res.ok || !data.request) {
        setError(data.error ?? "Unable to send collaboration request.");
        return;
      }
      setMyRequest(data.request);
      setJoinMessage("");
    } finally {
      setJoining(false);
    }
  }

  async function handleOpenChannel() {
    if (!project) return;
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "open_project",
        project_id: project.id,
      }),
    });
    const data = (await res.json()) as {
      conversationId?: string;
      error?: string;
    };
    if (res.ok && data.conversationId) {
      router.push(`/messages?conversationId=${data.conversationId}`);
    } else {
      setError(data.error ?? "Unable to open project channel.");
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!project || !taskTitle.trim()) return;
    setCreatingTask(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskTitle.trim(),
          description: taskDescription.trim(),
          assigned_to: taskAssignee || null,
          priority: taskPriority,
          due_date: taskDueDate || null,
        }),
      });
      const data = (await res.json()) as { task?: ProjectTask; error?: string };
      if (res.ok && data.task) {
        setTasks((prev) => [data.task!, ...prev]);
        setTaskTitle("");
        setTaskDescription("");
        setTaskDueDate("");
      } else {
        setError(data.error ?? "Failed to create task.");
      }
    } finally {
      setCreatingTask(false);
    }
  }

  async function handleTaskStatusChange(taskId: string, status: TaskStatus) {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const data = (await res.json()) as { task: ProjectTask };
      setTasks((prev) => prev.map((t) => (t.id === taskId ? data.task : t)));
    }
  }

  async function handleDeleteTask(taskId: string) {
    const res = await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
    if (res.ok) {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    }
  }

  async function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    if (!project || !commentText.trim()) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentText.trim() }),
      });
      const data = (await res.json()) as {
        comment?: ProjectComment;
        error?: string;
      };
      if (res.ok && data.comment) {
        setComments((prev) => [data.comment!, ...prev]);
        setCommentText("");
      } else {
        setError(data.error ?? "Unable to post comment.");
      }
    } finally {
      setPostingComment(false);
    }
  }

  async function handleStatusUpdate(newStatus: string) {
    if (!project) return;
    const res = await fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      setProject({ ...project, status: newStatus as ProjectWithOwner["status"] });
    }
  }

  async function handleAiReview() {
    if (!project) return;
    setReviewLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          feature: "project_reviewer",
          project_id: project.id,
          title: project.title,
          category: project.category,
          description: project.description,
          problem_statement: project.problem_statement,
          architecture_notes: project.architecture_notes,
          tech_stack: project.tech_stack,
          repo_url: project.repo_url,
        }),
      });
      const data = (await res.json()) as {
        result?: typeof aiReview;
        error?: string;
      };
      if (!res.ok || !data.result) {
        setError(data.error ?? "AI Review unavailable.");
        return;
      }
      setAiReview(data.result);
    } finally {
      setReviewLoading(false);
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!project) return;
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project_id: project.id,
        reason: reportReason,
        details: reportDetails,
      }),
    });
    if (res.ok) {
      setReportMsg("Report submitted to TechVault moderators.");
      setReportDetails("");
    } else {
      const data = (await res.json()) as { error?: string };
      setReportMsg(data.error ?? "Could not submit report.");
    }
  }

  if (!configured) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <SupabaseSetupCard feature="Project Details" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-400 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
        <span>Loading engineering project...</span>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <p className="text-xl font-bold text-white">
          {error ?? "Project not found"}
        </p>
        <Link
          href="/explore"
          className="inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Explore
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 space-y-6">
      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Header Card */}
      <div className="rounded-2xl border border-blue-500/20 bg-[#0b142b]/90 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-3 py-0.5 text-sky-300">
                {project.category}
              </span>
              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-0.5 text-slate-300">
                {project.difficulty}
              </span>
              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-0.5 font-mono text-slate-300">
                {project.stage}
              </span>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-0.5 text-emerald-300">
                {project.status}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              {project.title}
            </h1>
            <p className="text-base text-slate-300">{project.tagline}</p>

            {project.owner && (
              <div className="pt-1 flex items-center gap-2 text-xs text-slate-400">
                <span>Led by</span>
                <Link
                  href={`/profile?userId=${project.owner.id}`}
                  className="font-semibold text-sky-300 hover:underline"
                >
                  {project.owner.full_name}
                </Link>
                {project.owner.university && (
                  <span>• {project.owner.university}</span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveToggle}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                project.is_saved
                  ? "border-sky-400/50 bg-sky-500/20 text-sky-200"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400/40"
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${project.is_saved ? "fill-current" : ""}`}
              />
              {project.is_saved ? "Saved" : "Save"} ({project.saves_count})
            </button>

            {isMember && (
              <button
                type="button"
                onClick={handleOpenChannel}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                <MessageSquare className="h-4 w-4" />
                Team Channel
              </button>
            )}

            <button
              type="button"
              onClick={handleAiReview}
              disabled={reviewLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-500/15 px-3.5 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25 cursor-pointer"
            >
              {reviewLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              AI Review
            </button>

            {currentUserId && !isOwner && (
              <button
                type="button"
                onClick={() => setReportOpen((p) => !p)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-400 hover:text-amber-300 cursor-pointer"
                title="Report inappropriate project"
              >
                <Flag className="h-3.5 w-3.5" />
                Report
              </button>
            )}
          </div>
        </div>

        {/* External Links & Owner Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {project.repo_url && (
              <a
                href={project.repo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-slate-200 hover:border-sky-400/40"
              >
                <GitBranch className="h-3.5 w-3.5 text-sky-400" />
                Source Repository
                <ExternalLink className="h-3 w-3 text-slate-500" />
              </a>
            )}
            {project.demo_url && (
              <a
                href={project.demo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-slate-200 hover:border-sky-400/40"
              >
                <ExternalLink className="h-3.5 w-3.5 text-emerald-400" />
                Live Demo
              </a>
            )}
          </div>

          {isOwner && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Status:</span>
              <select
                value={project.status}
                onChange={(e) => handleStatusUpdate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                {PROJECT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Report Drawer */}
      {reportOpen && (
        <form
          onSubmit={handleSubmitReport}
          className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-amber-200">
              Report Project to Moderators
            </h3>
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <select
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            {REPORT_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            placeholder="Provide additional context for moderators..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          {reportMsg && (
            <p className="text-xs text-emerald-300">{reportMsg}</p>
          )}
          <button
            type="submit"
            className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
          >
            Submit Report
          </button>
        </form>
      )}

      {/* AI Review Output */}
      {aiReview && (
        <div className="rounded-2xl border border-purple-500/30 bg-[#111232]/90 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-purple-300" />
              <h2 className="text-lg font-bold text-white">
                AI Architecture &amp; Readiness Review
              </h2>
            </div>
            <span className="rounded-full border border-purple-400/40 bg-purple-500/20 px-3 py-1 font-mono text-xs font-bold text-purple-200">
              Score: {aiReview.overallScore}/100 • {aiReview.readinessLevel}
            </span>
          </div>
          <p className="text-sm text-slate-200">{aiReview.executiveSummary}</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl border border-emerald-500/20 bg-slate-950/60 p-4 space-y-1.5">
              <p className="font-bold text-emerald-300">Strengths</p>
              <ul className="list-disc pl-4 space-y-1 text-slate-300">
                {aiReview.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-amber-500/20 bg-slate-950/60 p-4 space-y-1.5">
              <p className="font-bold text-amber-300">Technical Gaps</p>
              <ul className="list-disc pl-4 space-y-1 text-slate-300">
                {aiReview.technicalGaps.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-sky-500/20 bg-slate-950/60 p-4 space-y-1.5">
              <p className="font-bold text-sky-300">Next Improvements</p>
              <ul className="list-disc pl-4 space-y-1 text-slate-300">
                {aiReview.actionableImprovements.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { key: "overview", label: "Overview & Files", icon: FileText },
          { key: "team", label: `Team (${members.length})`, icon: Users },
          ...(isMember
            ? [{ key: "tasks", label: `Task Board (${tasks.length})`, icon: Kanban }]
            : []),
          {
            key: "discussion",
            label: `Discussion (${comments.length})`,
            icon: MessageCircle,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() =>
                setActiveTab(
                  tab.key as "overview" | "team" | "tasks" | "discussion"
                )
              }
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-blue-600 text-white"
                  : "border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {project.cover_image_url && (
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
                <img
                  src={project.cover_image_url}
                  alt={project.title}
                  className="max-h-80 w-full object-cover"
                />
              </div>
            )}

            <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-4">
              <h2 className="text-lg font-bold text-white">
                Technical Description
              </h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">
                {project.description}
              </p>

              {project.problem_statement && (
                <div className="pt-3 border-t border-slate-800">
                  <h3 className="text-sm font-bold text-sky-300">
                    Problem Statement
                  </h3>
                  <p className="mt-1 whitespace-pre-line text-sm text-slate-300">
                    {project.problem_statement}
                  </p>
                </div>
              )}

              {project.architecture_notes && (
                <div className="pt-3 border-t border-slate-800">
                  <h3 className="text-sm font-bold text-sky-300">
                    System Architecture
                  </h3>
                  <p className="mt-1 whitespace-pre-line rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 font-mono text-xs text-slate-200">
                    {project.architecture_notes}
                  </p>
                </div>
              )}
            </div>

            {/* Project Files */}
            <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-white">
                  Project Files &amp; Schematics ({files.length})
                </h2>
                {isMember && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20">
                    {uploadingFile ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileUp className="h-3.5 w-3.5" />
                    )}
                    <span>{uploadingFile ? "Uploading..." : "Upload File"}</span>
                    <input
                      type="file"
                      onChange={handleFileUpload}
                      disabled={uploadingFile}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {files.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No attachments uploaded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-800">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <a
                          href={file.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono font-semibold text-sky-300 hover:underline truncate block"
                        >
                          {file.file_name}
                        </a>
                        <p className="text-slate-400 mt-0.5">
                          {formatBytes(file.file_size)}
                          {file.description ? ` • ${file.description}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={file.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-200 hover:border-sky-400/40"
                        >
                          Open
                        </a>
                        {(isOwner || file.uploader_id === currentUserId) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteFile(file.id)}
                            className="text-red-300 hover:text-red-200 p-1 cursor-pointer"
                            aria-label="Delete file"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Sidebar Metadata */}
          <div className="space-y-5">
            <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-5 space-y-4">
              <h3 className="text-sm font-bold text-white">Tech Stack</h3>
              <div className="flex flex-wrap gap-1.5">
                {(project.tech_stack ?? []).map((tech) => (
                  <span
                    key={tech}
                    className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 font-mono text-xs text-sky-300"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">
                Open Teammate Roles
              </h3>
              {project.looking_for_roles?.length ? (
                <ul className="space-y-2 text-xs text-slate-300">
                  {project.looking_for_roles.map((role) => (
                    <li
                      key={role}
                      className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2"
                    >
                      {role}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">
                  No specific open roles listed.
                </p>
              )}
            </div>

            {/* Join Team CTA */}
            {!isMember && (
              <div className="rounded-2xl border border-sky-500/30 bg-[#0c1a3a]/90 p-5 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-sky-400" />
                  Join This Engineering Team
                </h3>

                {!currentUserId ? (
                  <div className="space-y-2 text-xs text-slate-300">
                    <p>Sign in to send a collaboration request.</p>
                    <Link
                      href="/login"
                      className="inline-block rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white"
                    >
                      Sign In
                    </Link>
                  </div>
                ) : myRequest && myRequest.status === "pending" ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                    Your join request for <strong>{myRequest.desired_role}</strong>{" "}
                    is pending owner review.
                  </div>
                ) : (
                  <form onSubmit={handleJoinSubmit} className="space-y-3">
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Role You Want to Fill
                      </label>
                      <input
                        type="text"
                        required
                        value={desiredRole}
                        onChange={(e) => setDesiredRole(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Why You&apos;re a Great Fit
                      </label>
                      <textarea
                        required
                        rows={3}
                        value={joinMessage}
                        onChange={(e) => setJoinMessage(e.target.value)}
                        placeholder="Share your relevant experience, coursework, or GitHub projects..."
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={joining}
                      className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                    >
                      {joining ? "Sending Request..." : "Request to Collaborate"}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "team" && (
        <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-white">
              Active Project Team ({members.length})
            </h2>
            {isOwner && (
              <Link
                href="/collaboration"
                className="text-xs font-semibold text-sky-400 hover:underline"
              >
                Review Join Requests in Collaboration Hub →
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {members.map((member) => (
              <div
                key={member.id}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/profile?userId=${member.user_id}`}
                    className="font-bold text-white hover:text-sky-300 truncate"
                  >
                    {member.profile?.full_name || "Team Member"}
                  </Link>
                  <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-[11px] text-sky-300">
                    {member.role}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  {member.profile?.university || member.profile?.major}
                </p>
                {member.profile?.skills && member.profile.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {member.profile.skills.slice(0, 4).map((skill) => (
                      <span
                        key={skill}
                        className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "tasks" && isMember && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateTask}
            className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Plus className="h-4 w-4 text-sky-400" />
              Assign New Team Task
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Task title (e.g. Calibrate IMU filter)"
                className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <select
                value={taskAssignee}
                onChange={(e) => setTaskAssignee(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.profile?.full_name || m.role}
                  </option>
                ))}
              </select>
              <select
                value={taskPriority}
                onChange={(e) =>
                  setTaskPriority(e.target.value as TaskPriority)
                }
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>
                    Priority: {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                placeholder="Notes or acceptance criteria..."
                className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <input
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={creatingTask}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                {creatingTask ? "Adding..." : "Add Task"}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {TASK_STATUSES.map((col) => {
              const colTasks = tasks.filter((t) => t.status === col.value);
              return (
                <div
                  key={col.value}
                  className="rounded-2xl border border-slate-800 bg-[#0b142b]/75 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span>{col.label}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      {colTasks.length}
                    </span>
                  </div>

                  {colTasks.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      No tasks
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {colTasks.map((task) => (
                        <div
                          key={task.id}
                          className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-white">
                              {task.title}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              className="text-slate-500 hover:text-red-300"
                              aria-label="Delete task"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {task.description && (
                            <p className="text-[11px] text-slate-400">
                              {task.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400">
                            <span>
                              {task.assignee?.full_name || "Unassigned"}
                            </span>
                            <span className="uppercase font-mono text-sky-300">
                              {task.priority}
                            </span>
                          </div>
                          <select
                            value={task.status}
                            onChange={(e) =>
                              handleTaskStatusChange(
                                task.id,
                                e.target.value as TaskStatus
                              )
                            }
                            className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s.value} value={s.value}>
                                Move to: {s.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === "discussion" && (
        <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-6 space-y-5">
          <h2 className="text-lg font-bold text-white">
            Engineering Discussion &amp; Feedback
          </h2>

          {currentUserId ? (
            <form onSubmit={handlePostComment} className="flex gap-2.5">
              <input
                type="text"
                required
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Ask about component choices, architecture, or suggest an improvement..."
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500"
              />
              <button
                type="submit"
                disabled={postingComment}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Post
              </button>
            </form>
          ) : (
            <p className="text-xs text-slate-400">
              <Link href="/login" className="text-sky-400 hover:underline">
                Sign in
              </Link>{" "}
              to join the engineering discussion.
            </p>
          )}

          <div className="space-y-3">
            {comments.length === 0 ? (
              <p className="text-sm text-slate-400">
                No comments yet. Start the technical conversation!
              </p>
            ) : (
              comments.map((comment) => (
                <div
                  key={comment.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-sky-300 flex items-center gap-1.5">
                      {comment.author?.full_name || "Student"}
                      {comment.author?.is_verified && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      )}
                    </span>
                    <span className="text-slate-500">
                      {new Date(comment.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-200">{comment.content}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
