import type {
  AvailabilityStatus,
  DifficultyLevel,
  ProjectStage,
  ProjectStatus,
  TaskPriority,
  TaskStatus,
} from "@/types/database";

export const ENGINEERING_CATEGORIES = [
  "Computer & Systems Engineering",
  "AI & Machine Learning",
  "Robotics & Mechatronics",
  "Embedded Systems & IoT",
  "Aerospace & Drones",
  "Biomedical Engineering",
  "CleanTech & Energy",
  "Civil & Structural",
  "Cybersecurity & Networks",
  "Software & Cloud Systems",
  "Mechanical & CAD",
] as const;

export const DIFFICULTY_LEVELS: DifficultyLevel[] = [
  "Beginner",
  "Intermediate",
  "Advanced",
];

export const PROJECT_STAGES: ProjectStage[] = [
  "Concept",
  "Prototype",
  "MVP",
  "Production",
];

export const PROJECT_STATUSES: ProjectStatus[] = [
  "Looking for Team",
  "Active",
  "Completed",
  "Archived",
];

export const AVAILABILITY_OPTIONS: AvailabilityStatus[] = [
  "Open to Collaborate",
  "Leading a Project",
  "Busy / Studying",
  "Available for Hackathons",
];

export const TASK_STATUSES: { value: TaskStatus; label: string }[] = [
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "review", label: "In Review" },
  { value: "done", label: "Done" },
];

export const TASK_PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

export const ACADEMIC_YEARS = [
  "Freshman",
  "Sophomore",
  "Junior",
  "Senior",
  "Graduate / Master's",
  "PhD Researcher",
  "Undergraduate",
] as const;

export const REPORT_REASONS = [
  "Plagiarism or unauthorized proprietary code",
  "Spam or non-engineering promotion",
  "Inappropriate or unsafe content",
  "Broken or malicious external links",
  "Misleading technical claims",
] as const;

export const MAX_PROJECT_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_AVATAR_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB

export const ALLOWED_PROJECT_FILE_EXTENSIONS = new Set([
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".svg",
  ".zip",
  ".md",
  ".txt",
  ".csv",
  ".json",
  ".stl",
  ".step",
  ".stp",
  ".py",
  ".ts",
  ".tsx",
  ".cpp",
  ".c",
  ".h",
  ".ino",
]);

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function validateProjectFile(file: {
  name: string;
  size: number;
  type?: string;
}): string | null {
  if (file.size <= 0) {
    return "Uploaded file appears to be empty.";
  }
  if (file.size > MAX_PROJECT_FILE_SIZE_BYTES) {
    return `File "${file.name}" exceeds the ${formatBytes(MAX_PROJECT_FILE_SIZE_BYTES)} limit.`;
  }
  const lower = file.name.toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : "";
  if (!ALLOWED_PROJECT_FILE_EXTENSIONS.has(ext)) {
    return `File extension "${ext || "unknown"}" is not permitted. Allowed: PDF, images, CAD (STL/STEP), source archives, or docs.`;
  }
  return null;
}

export function parseTagInput(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    )
  ).slice(0, 20);
}
