export type UserRole = "student" | "moderator" | "admin";

export type AvailabilityStatus =
  | "Open to Collaborate"
  | "Leading a Project"
  | "Busy / Studying"
  | "Available for Hackathons";

export type DifficultyLevel = "Beginner" | "Intermediate" | "Advanced";

export type ProjectStage = "Concept" | "Prototype" | "MVP" | "Production";

export type ProjectStatus =
  | "Looking for Team"
  | "Active"
  | "Completed"
  | "Archived";

export type ModerationStatus = "approved" | "flagged" | "removed";

export type CollabRequestStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "withdrawn";

export type TaskStatus = "todo" | "in_progress" | "review" | "done";

export type TaskPriority = "low" | "medium" | "high";

export type ReportStatus = "open" | "reviewed" | "dismissed" | "actioned";

export type AiFeatureType =
  | "idea_generator"
  | "smart_recommendation"
  | "teammate_matching"
  | "description_generator"
  | "project_reviewer"
  | "assistant_chat";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  university: string;
  major: string;
  academic_year: string;
  bio: string;
  skills: string[];
  interests: string[];
  achievements: string[];
  github_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  availability: AvailabilityStatus;
  role: UserRole;
  is_verified: boolean;
  is_suspended: boolean;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  owner_id: string;
  title: string;
  tagline: string;
  description: string;
  problem_statement: string;
  architecture_notes: string;
  category: string;
  difficulty: DifficultyLevel;
  stage: ProjectStage;
  status: ProjectStatus;
  tech_stack: string[];
  looking_for_roles: string[];
  repo_url: string | null;
  demo_url: string | null;
  cover_image_url: string | null;
  is_featured: boolean;
  moderation_status: ModerationStatus;
  saves_count: number;
  members_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectOwnerSummary {
  id: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  university: string;
  major: string;
  skills?: string[];
  is_verified?: boolean;
}

export interface ProjectWithOwner extends Project {
  owner?: ProjectOwnerSummary | null;
  is_saved?: boolean;
}

export interface ProjectFile {
  id: string;
  project_id: string;
  uploader_id: string;
  file_name: string;
  file_path: string;
  file_url: string;
  file_type: string;
  file_size: number;
  description: string;
  created_at: string;
}

export interface ProjectMember {
  id: string;
  project_id: string;
  user_id: string;
  role: string;
  joined_at: string;
  profile?: ProjectOwnerSummary | null;
}

export interface CollaborationRequest {
  id: string;
  project_id: string;
  requester_id: string;
  desired_role: string;
  message: string;
  status: CollabRequestStatus;
  reviewer_note: string | null;
  created_at: string;
  updated_at: string;
  requester?: ProjectOwnerSummary | null;
  project?: Pick<Project, "id" | "title" | "category" | "owner_id" | "status"> | null;
}

export interface ProjectComment {
  id: string;
  project_id: string;
  author_id: string;
  content: string;
  created_at: string;
  author?: ProjectOwnerSummary | null;
}

export interface ProjectTask {
  id: string;
  project_id: string;
  created_by: string;
  assigned_to: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  assignee?: ProjectOwnerSummary | null;
}

export interface ProjectReport {
  id: string;
  project_id: string;
  reporter_id: string;
  reason: string;
  details: string;
  status: ReportStatus;
  resolution_note: string | null;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
  project?: Pick<Project, "id" | "title" | "category" | "moderation_status"> | null;
  reporter?: Pick<Profile, "id" | "full_name" | "email"> | null;
}

export interface Conversation {
  id: string;
  type: "direct" | "project";
  title: string | null;
  project_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConversationParticipant {
  id: string;
  conversation_id: string;
  user_id: string;
  last_read_at: string;
  joined_at: string;
  profile?: ProjectOwnerSummary | null;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  sender?: ProjectOwnerSummary | null;
}

export interface ConversationSummary extends Conversation {
  participants: ConversationParticipant[];
  last_message: Message | null;
  project?: Pick<Project, "id" | "title"> | null;
}

export interface AiInteraction {
  id: string;
  user_id: string;
  feature_type: AiFeatureType;
  prompt_summary: string;
  input_payload: Record<string, unknown>;
  output_payload: Record<string, unknown>;
  model_used: string;
  created_at: string;
}
