-- ============================================================================
-- TechVault — Complete PostgreSQL Schema, RLS Policies, Triggers, RPCs & Storage
-- Run this entire script in the Supabase SQL Editor (Project -> SQL Editor).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES TABLE (extends auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null default '',
  username text unique,
  avatar_url text,
  university text not null default '',
  major text not null default 'Computer & Systems Engineering',
  academic_year text not null default 'Undergraduate',
  bio text not null default '',
  skills text[] not null default '{}',
  interests text[] not null default '{}',
  achievements text[] not null default '{}',
  github_url text,
  linkedin_url text,
  portfolio_url text,
  availability text not null default 'Open to Collaborate'
    check (availability in ('Open to Collaborate', 'Leading a Project', 'Busy / Studying', 'Available for Hackathons')),
  role text not null default 'student'
    check (role in ('student', 'moderator', 'admin')),
  is_verified boolean not null default false,
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_skills_gin_idx on public.profiles using gin (skills);
create index if not exists profiles_role_idx on public.profiles (role);

-- ----------------------------------------------------------------------------
-- 2. PROJECTS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  tagline text not null default '',
  description text not null,
  problem_statement text not null default '',
  architecture_notes text not null default '',
  category text not null,
  difficulty text not null default 'Intermediate'
    check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  stage text not null default 'Prototype'
    check (stage in ('Concept', 'Prototype', 'MVP', 'Production')),
  status text not null default 'Looking for Team'
    check (status in ('Looking for Team', 'Active', 'Completed', 'Archived')),
  tech_stack text[] not null default '{}',
  looking_for_roles text[] not null default '{}',
  repo_url text,
  demo_url text,
  cover_image_url text,
  is_featured boolean not null default false,
  moderation_status text not null default 'approved'
    check (moderation_status in ('approved', 'flagged', 'removed')),
  saves_count integer not null default 0,
  members_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_owner_idx on public.projects (owner_id);
create index if not exists projects_category_idx on public.projects (category);
create index if not exists projects_status_idx on public.projects (status);
create index if not exists projects_created_idx on public.projects (created_at desc);
create index if not exists projects_tech_stack_gin_idx on public.projects using gin (tech_stack);

-- ----------------------------------------------------------------------------
-- 3. PROJECT FILES TABLE (Supporting attachments in Supabase Storage)
-- ----------------------------------------------------------------------------
create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  file_name text not null,
  file_path text not null,
  file_url text not null,
  file_type text not null default 'application/octet-stream',
  file_size bigint not null default 0,
  description text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists project_files_project_idx on public.project_files (project_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. SAVED PROJECTS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.saved_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, project_id)
);

create index if not exists saved_projects_user_idx on public.saved_projects (user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 5. PROJECT MEMBERS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'Collaborator',
  joined_at timestamptz not null default now(),
  unique (project_id, user_id)
);

create index if not exists project_members_user_idx on public.project_members (user_id);
create index if not exists project_members_project_idx on public.project_members (project_id);

-- ----------------------------------------------------------------------------
-- 6. COLLABORATION REQUESTS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.collaboration_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  desired_role text not null,
  message text not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  reviewer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists collab_requests_pending_unique
  on public.collaboration_requests (project_id, requester_id)
  where status = 'pending';

create index if not exists collab_requests_project_idx on public.collaboration_requests (project_id, status);
create index if not exists collab_requests_requester_idx on public.collaboration_requests (requester_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 7. PROJECT COMMENTS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.project_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists project_comments_project_idx on public.project_comments (project_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 8. MESSAGING TABLES (Direct & Project Team Channels)
-- ----------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'direct' check (type in ('direct', 'project')),
  title text,
  project_id uuid references public.projects(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists conversations_project_unique
  on public.conversations (project_id)
  where type = 'project' and project_id is not null;

create table if not exists public.conversation_participants (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  unique (conversation_id, user_id)
);

create index if not exists conv_participants_user_idx on public.conversation_participants (user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists messages_conv_created_idx on public.messages (conversation_id, created_at asc);

-- ----------------------------------------------------------------------------
-- 9. AI INTERACTIONS LOG TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.ai_interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  feature_type text not null
    check (feature_type in (
      'idea_generator',
      'smart_recommendation',
      'teammate_matching',
      'description_generator',
      'project_reviewer',
      'assistant_chat'
    )),
  prompt_summary text not null,
  input_payload jsonb not null default '{}'::jsonb,
  output_payload jsonb not null default '{}'::jsonb,
  model_used text not null default 'gemini-4-hydrogen',
  created_at timestamptz not null default now()
);

create index if not exists ai_interactions_user_idx on public.ai_interactions (user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 10. PROJECT TASKS TABLE (Private Team Collaboration Task Board)
-- ----------------------------------------------------------------------------
create table if not exists public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  assigned_to uuid references public.profiles(id) on delete set null,
  title text not null,
  description text not null default '',
  status text not null default 'todo'
    check (status in ('todo', 'in_progress', 'review', 'done')),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists project_tasks_project_idx on public.project_tasks (project_id, status, created_at desc);
create index if not exists project_tasks_assignee_idx on public.project_tasks (assigned_to);

-- ----------------------------------------------------------------------------
-- 11. PROJECT REPORTS TABLE (Content Moderation & Safety)
-- ----------------------------------------------------------------------------
create table if not exists public.project_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  details text not null default '',
  status text not null default 'open'
    check (status in ('open', 'reviewed', 'dismissed', 'actioned')),
  resolution_note text,
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists project_reports_status_idx on public.project_reports (status, created_at desc);
create index if not exists project_reports_project_idx on public.project_reports (project_id);

-- ============================================================================
-- SECURITY DEFINER HELPER FUNCTIONS (avoid RLS recursion)
-- ============================================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'moderator')
  );
$$;

create or replace function public.is_project_owner(proj_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.projects
    where id = proj_id and owner_id = auth.uid()
  );
$$;

create or replace function public.is_project_member(proj_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.project_members
    where project_id = proj_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_conversation_participant(conv_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_participants
    where conversation_id = conv_id and user_id = auth.uid()
  );
$$;

-- ============================================================================
-- TRIGGERS & AUTOMATION
-- ============================================================================

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists projects_touch_updated_at on public.projects;
create trigger projects_touch_updated_at
  before update on public.projects
  for each row execute function public.touch_updated_at();

drop trigger if exists collab_requests_touch_updated_at on public.collaboration_requests;
create trigger collab_requests_touch_updated_at
  before update on public.collaboration_requests
  for each row execute function public.touch_updated_at();

drop trigger if exists project_tasks_touch_updated_at on public.project_tasks;
create trigger project_tasks_touch_updated_at
  before update on public.project_tasks
  for each row execute function public.touch_updated_at();

drop trigger if exists project_reports_touch_updated_at on public.project_reports;
create trigger project_reports_touch_updated_at
  before update on public.project_reports
  for each row execute function public.touch_updated_at();

-- Prevent non-admins from escalating role, verified status, or suspension
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role = old.role;
    new.is_verified = old.is_verified;
    new.is_suspended = old.is_suspended;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_privileges on public.profiles;
create trigger profiles_guard_privileges
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

-- Auto-create profile when a user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  final_username text;
  meta jsonb;
begin
  meta := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  base_username := regexp_replace(lower(split_part(coalesce(new.email, 'student'), '@', 1)), '[^a-z0-9_]', '', 'g');
  if length(base_username) < 3 then
    base_username := 'engineer';
  end if;
  final_username := base_username || '_' || substr(replace(new.id::text, '-', ''), 1, 6);

  insert into public.profiles (
    id,
    email,
    full_name,
    username,
    university,
    major,
    academic_year,
    skills,
    interests
  ) values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(meta->>'full_name', ''), split_part(coalesce(new.email, 'Student'), '@', 1)),
    coalesce(nullif(meta->>'username', ''), final_username),
    coalesce(meta->>'university', ''),
    coalesce(nullif(meta->>'major', ''), 'Computer & Systems Engineering'),
    coalesce(nullif(meta->>'academic_year', ''), 'Undergraduate'),
    case
      when jsonb_typeof(meta->'skills') = 'array'
      then array(select jsonb_array_elements_text(meta->'skills'))
      else '{}'::text[]
    end,
    case
      when jsonb_typeof(meta->'interests') = 'array'
      then array(select jsonb_array_elements_text(meta->'interests'))
      else '{}'::text[]
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Auto-add project owner to project_members
create or replace function public.handle_new_project()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.project_members (project_id, user_id, role)
  values (new.id, new.owner_id, 'Project Lead')
  on conflict (project_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_project_created on public.projects;
create trigger on_project_created
  after insert on public.projects
  for each row execute function public.handle_new_project();

-- Keep projects.saves_count synchronized
create or replace function public.sync_project_saves_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_project uuid;
begin
  target_project := coalesce(new.project_id, old.project_id);
  update public.projects
  set saves_count = (
    select count(*)::integer from public.saved_projects where project_id = target_project
  )
  where id = target_project;
  return coalesce(new, old);
end;
$$;

drop trigger if exists saved_projects_sync_count on public.saved_projects;
create trigger saved_projects_sync_count
  after insert or delete on public.saved_projects
  for each row execute function public.sync_project_saves_count();

-- Keep projects.members_count synchronized
create or replace function public.sync_project_members_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_project uuid;
begin
  target_project := coalesce(new.project_id, old.project_id);
  update public.projects
  set members_count = greatest(1, (
    select count(*)::integer from public.project_members where project_id = target_project
  ))
  where id = target_project;
  return coalesce(new, old);
end;
$$;

drop trigger if exists project_members_sync_count on public.project_members;
create trigger project_members_sync_count
  after insert or delete on public.project_members
  for each row execute function public.sync_project_members_count();

-- Update conversation timestamp on new message
create or replace function public.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations
  set updated_at = now()
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists on_message_created on public.messages;
create trigger on_message_created
  after insert on public.messages
  for each row execute function public.handle_new_message();

-- ============================================================================
-- RPC FUNCTIONS FOR ATOMIC COLLABORATION & MESSAGING WORKFLOWS
-- ============================================================================

-- Accept or reject a collaboration request atomically
create or replace function public.respond_to_collaboration_request(
  p_request_id uuid,
  p_new_status text,
  p_reviewer_note text default null
)
returns public.collaboration_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  req public.collaboration_requests;
  proj public.projects;
  conv_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_new_status not in ('accepted', 'rejected') then
    raise exception 'Invalid decision status';
  end if;

  select * into req from public.collaboration_requests where id = p_request_id;
  if not found then
    raise exception 'Collaboration request not found';
  end if;

  select * into proj from public.projects where id = req.project_id;
  if not found then
    raise exception 'Project not found';
  end if;

  if proj.owner_id <> auth.uid() and not public.is_admin() then
    raise exception 'Only the project owner can respond to this request';
  end if;

  update public.collaboration_requests
  set status = p_new_status,
      reviewer_note = coalesce(p_reviewer_note, reviewer_note),
      updated_at = now()
  where id = p_request_id
  returning * into req;

  if p_new_status = 'accepted' then
    insert into public.project_members (project_id, user_id, role)
    values (req.project_id, req.requester_id, req.desired_role)
    on conflict (project_id, user_id) do update set role = excluded.role;

    -- Ensure project team channel exists and includes owner + accepted member
    select id into conv_id
    from public.conversations
    where type = 'project' and project_id = req.project_id;

    if conv_id is null then
      insert into public.conversations (type, title, project_id, created_by)
      values ('project', proj.title || ' — Team Channel', req.project_id, proj.owner_id)
      returning id into conv_id;
    end if;

    insert into public.conversation_participants (conversation_id, user_id)
    values (conv_id, proj.owner_id), (conv_id, req.requester_id)
    on conflict (conversation_id, user_id) do nothing;
  end if;

  return req;
end;
$$;

-- Get or create a 1-on-1 direct conversation between auth.uid() and p_target_user_id
create or replace function public.get_or_create_direct_conversation(p_target_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  existing_conv uuid;
begin
  if me is null then
    raise exception 'Authentication required';
  end if;
  if me = p_target_user_id then
    raise exception 'Cannot create a direct conversation with yourself';
  end if;

  select c.id into existing_conv
  from public.conversations c
  join public.conversation_participants cp1 on cp1.conversation_id = c.id and cp1.user_id = me
  join public.conversation_participants cp2 on cp2.conversation_id = c.id and cp2.user_id = p_target_user_id
  where c.type = 'direct'
  limit 1;

  if existing_conv is not null then
    return existing_conv;
  end if;

  insert into public.conversations (type, created_by)
  values ('direct', me)
  returning id into existing_conv;

  insert into public.conversation_participants (conversation_id, user_id)
  values (existing_conv, me), (existing_conv, p_target_user_id)
  on conflict (conversation_id, user_id) do nothing;

  return existing_conv;
end;
$$;

-- Get or create a project team channel for members/owner
create or replace function public.get_or_create_project_conversation(p_project_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  proj public.projects;
  conv_id uuid;
begin
  if me is null then
    raise exception 'Authentication required';
  end if;

  select * into proj from public.projects where id = p_project_id;
  if not found then
    raise exception 'Project not found';
  end if;

  if proj.owner_id <> me and not public.is_project_member(p_project_id) and not public.is_admin() then
    raise exception 'Only project team members can open the project channel';
  end if;

  select id into conv_id
  from public.conversations
  where type = 'project' and project_id = p_project_id;

  if conv_id is null then
    insert into public.conversations (type, title, project_id, created_by)
    values ('project', proj.title || ' — Team Channel', p_project_id, proj.owner_id)
    returning id into conv_id;
  end if;

  insert into public.conversation_participants (conversation_id, user_id)
  select conv_id, pm.user_id
  from public.project_members pm
  where pm.project_id = p_project_id
  on conflict (conversation_id, user_id) do nothing;

  return conv_id;
end;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_files enable row level security;
alter table public.saved_projects enable row level security;
alter table public.project_members enable row level security;
alter table public.collaboration_requests enable row level security;
alter table public.project_comments enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.ai_interactions enable row level security;
alter table public.project_tasks enable row level security;
alter table public.project_reports enable row level security;

-- Profiles policies
drop policy if exists "Profiles are publicly viewable" on public.profiles;
create policy "Profiles are publicly viewable"
  on public.profiles for select using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "Users or admins can update profiles" on public.profiles;
create policy "Users or admins can update profiles"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- Projects policies
drop policy if exists "Approved projects are viewable" on public.projects;
create policy "Approved projects are viewable"
  on public.projects for select
  using (moderation_status = 'approved' or owner_id = auth.uid() or public.is_admin());

drop policy if exists "Authenticated users can create projects" on public.projects;
create policy "Authenticated users can create projects"
  on public.projects for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Owners or admins can update projects" on public.projects;
create policy "Owners or admins can update projects"
  on public.projects for update
  using (auth.uid() = owner_id or public.is_admin())
  with check (auth.uid() = owner_id or public.is_admin());

drop policy if exists "Owners or admins can delete projects" on public.projects;
create policy "Owners or admins can delete projects"
  on public.projects for delete
  using (auth.uid() = owner_id or public.is_admin());

-- Project files policies
drop policy if exists "Project files are viewable" on public.project_files;
create policy "Project files are viewable"
  on public.project_files for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.moderation_status = 'approved'
          or p.owner_id = auth.uid()
          or public.is_project_member(p.id)
          or public.is_staff()
        )
    )
  );

drop policy if exists "Project owners or members can upload files" on public.project_files;
create policy "Project owners or members can upload files"
  on public.project_files for insert
  with check (
    auth.uid() = uploader_id
    and (public.is_project_owner(project_id) or public.is_project_member(project_id))
  );

drop policy if exists "Uploaders, owners, or admins can delete project files" on public.project_files;
create policy "Uploaders, owners, or admins can delete project files"
  on public.project_files for delete
  using (
    auth.uid() = uploader_id
    or public.is_project_owner(project_id)
    or public.is_admin()
  );

-- Saved projects policies
drop policy if exists "Users view their own saved projects" on public.saved_projects;
create policy "Users view their own saved projects"
  on public.saved_projects for select using (auth.uid() = user_id);

drop policy if exists "Users can save projects" on public.saved_projects;
create policy "Users can save projects"
  on public.saved_projects for insert with check (auth.uid() = user_id);

drop policy if exists "Users can unsave projects" on public.saved_projects;
create policy "Users can unsave projects"
  on public.saved_projects for delete using (auth.uid() = user_id);

-- Project members policies
drop policy if exists "Project members are viewable" on public.project_members;
create policy "Project members are viewable"
  on public.project_members for select using (true);

drop policy if exists "Owners or admins can add project members" on public.project_members;
create policy "Owners or admins can add project members"
  on public.project_members for insert
  with check (public.is_project_owner(project_id) or public.is_admin());

drop policy if exists "Owners or admins can update project members" on public.project_members;
create policy "Owners or admins can update project members"
  on public.project_members for update
  using (public.is_project_owner(project_id) or public.is_admin());

drop policy if exists "Members, owners, or admins can remove members" on public.project_members;
create policy "Members, owners, or admins can remove members"
  on public.project_members for delete
  using (
    auth.uid() = user_id
    or public.is_project_owner(project_id)
    or public.is_admin()
  );

-- Collaboration requests policies
drop policy if exists "Requesters, project owners, or admins can view requests" on public.collaboration_requests;
create policy "Requesters, project owners, or admins can view requests"
  on public.collaboration_requests for select
  using (
    auth.uid() = requester_id
    or public.is_project_owner(project_id)
    or public.is_admin()
  );

drop policy if exists "Users can submit join requests" on public.collaboration_requests;
create policy "Users can submit join requests"
  on public.collaboration_requests for insert
  with check (
    auth.uid() = requester_id
    and not public.is_project_owner(project_id)
  );

drop policy if exists "Requesters, owners, or admins can update requests" on public.collaboration_requests;
create policy "Requesters, owners, or admins can update requests"
  on public.collaboration_requests for update
  using (
    auth.uid() = requester_id
    or public.is_project_owner(project_id)
    or public.is_admin()
  );

drop policy if exists "Requesters or admins can delete requests" on public.collaboration_requests;
create policy "Requesters or admins can delete requests"
  on public.collaboration_requests for delete
  using (auth.uid() = requester_id or public.is_admin());

-- Project comments policies
drop policy if exists "Project comments are viewable" on public.project_comments;
create policy "Project comments are viewable"
  on public.project_comments for select using (true);

drop policy if exists "Authenticated users can post comments" on public.project_comments;
create policy "Authenticated users can post comments"
  on public.project_comments for insert with check (auth.uid() = author_id);

drop policy if exists "Authors, owners, or admins can delete comments" on public.project_comments;
create policy "Authors, owners, or admins can delete comments"
  on public.project_comments for delete
  using (
    auth.uid() = author_id
    or public.is_project_owner(project_id)
    or public.is_admin()
  );

-- Messaging policies
drop policy if exists "Participants can view conversations" on public.conversations;
create policy "Participants can view conversations"
  on public.conversations for select
  using (public.is_conversation_participant(id) or public.is_admin());

drop policy if exists "Authenticated users can create conversations" on public.conversations;
create policy "Authenticated users can create conversations"
  on public.conversations for insert with check (auth.uid() = created_by);

drop policy if exists "Participants can view participant rows" on public.conversation_participants;
create policy "Participants can view participant rows"
  on public.conversation_participants for select
  using (public.is_conversation_participant(conversation_id) or public.is_admin());

drop policy if exists "Users can update their own read timestamp" on public.conversation_participants;
create policy "Users can update their own read timestamp"
  on public.conversation_participants for update
  using (auth.uid() = user_id);

drop policy if exists "Participants can read messages" on public.messages;
create policy "Participants can read messages"
  on public.messages for select
  using (public.is_conversation_participant(conversation_id) or public.is_admin());

drop policy if exists "Participants can send messages" on public.messages;
create policy "Participants can send messages"
  on public.messages for insert
  with check (
    auth.uid() = sender_id
    and public.is_conversation_participant(conversation_id)
  );

-- AI interactions policies
drop policy if exists "Users or admins can view AI history" on public.ai_interactions;
create policy "Users or admins can view AI history"
  on public.ai_interactions for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users can log their own AI runs" on public.ai_interactions;
create policy "Users can log their own AI runs"
  on public.ai_interactions for insert with check (auth.uid() = user_id);

drop policy if exists "Users or admins can delete AI logs" on public.ai_interactions;
create policy "Users or admins can delete AI logs"
  on public.ai_interactions for delete
  using (auth.uid() = user_id or public.is_admin());

-- Project tasks policies (private to project owners, team members, and admins)
drop policy if exists "Team members can view project tasks" on public.project_tasks;
create policy "Team members can view project tasks"
  on public.project_tasks for select
  using (
    public.is_project_owner(project_id)
    or public.is_project_member(project_id)
    or public.is_admin()
  );

drop policy if exists "Team members can create project tasks" on public.project_tasks;
create policy "Team members can create project tasks"
  on public.project_tasks for insert
  with check (
    auth.uid() = created_by
    and (
      public.is_project_owner(project_id)
      or public.is_project_member(project_id)
      or public.is_admin()
    )
  );

drop policy if exists "Team members can update project tasks" on public.project_tasks;
create policy "Team members can update project tasks"
  on public.project_tasks for update
  using (
    public.is_project_owner(project_id)
    or public.is_project_member(project_id)
    or public.is_admin()
  );

drop policy if exists "Owners, creators, or admins can delete project tasks" on public.project_tasks;
create policy "Owners, creators, or admins can delete project tasks"
  on public.project_tasks for delete
  using (
    auth.uid() = created_by
    or public.is_project_owner(project_id)
    or public.is_admin()
  );

-- Project reports policies (moderation & safety)
drop policy if exists "Reporters and staff can view reports" on public.project_reports;
create policy "Reporters and staff can view reports"
  on public.project_reports for select
  using (auth.uid() = reporter_id or public.is_staff());

drop policy if exists "Authenticated users can submit reports" on public.project_reports;
create policy "Authenticated users can submit reports"
  on public.project_reports for insert
  with check (auth.uid() = reporter_id);

drop policy if exists "Staff can moderate reports" on public.project_reports;
create policy "Staff can moderate reports"
  on public.project_reports for update
  using (public.is_staff());

-- ============================================================================
-- REALTIME PUBLICATION FOR MESSAGES
-- ============================================================================
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
exception
  when others then
    null;
end $$;

-- ============================================================================
-- SUPABASE STORAGE BUCKETS & POLICIES
-- ============================================================================
insert into storage.buckets (id, name, public)
values
  ('project-files', 'project-files', true),
  ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- Project files bucket policies
drop policy if exists "Public can read project-files" on storage.objects;
create policy "Public can read project-files"
  on storage.objects for select
  using (bucket_id = 'project-files');

drop policy if exists "Authenticated users can upload project-files" on storage.objects;
create policy "Authenticated users can upload project-files"
  on storage.objects for insert
  with check (
    bucket_id = 'project-files'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owners can delete their project-files" on storage.objects;
create policy "Owners can delete their project-files"
  on storage.objects for delete
  using (
    bucket_id = 'project-files'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Avatars bucket policies
drop policy if exists "Public can read avatars" on storage.objects;
create policy "Public can read avatars"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "Authenticated users can upload their avatar" on storage.objects;
create policy "Authenticated users can upload their avatar"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated users can update their avatar" on storage.objects;
create policy "Authenticated users can update their avatar"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated users can delete their avatar" on storage.objects;
create policy "Authenticated users can delete their avatar"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
