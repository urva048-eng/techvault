# TechVault — AI-Powered Engineering Project Collaboration Platform

TechVault is a full-stack university engineering project hub built with **Next.js (TypeScript)**, **Tailwind CSS**, **Supabase (PostgreSQL, Auth, Storage, Realtime)**, and the **Google Gemini API (`@google/genai`)**.

It enables engineering students to share open-source projects, upload schematics/CAD/PDF files, form multidisciplinary teams, manage project tasks, communicate in real time, and leverage AI mentorship.

---

## Core Modules

- **Home & Showcase (`/`)**: Platform overview, live project counters, and featured engineering builds.
- **Explore Projects (`/explore`)**: Search by keyword/stack and filter by engineering discipline, difficulty (`Beginner`, `Intermediate`, `Advanced`), build stage (`Concept`, `Prototype`, `MVP`, `Production`), recruitment status, and trending saves.
- **Project Details & Team Workspace (`/projects/[id]`)**: Technical specs, file attachments, bookmarking, team roster, join requests, private team Kanban task board (`project_tasks`), discussion comments, AI project review, and moderation reporting.
- **Upload Project (`/upload`)**: Publish projects with integrated **Gemini AI Spec Polish** and validated multi-file storage uploads (`project-files` bucket, max 10 MB).
- **AI Project Assistant (`/ai-assistant`)**:
  1. **AI Idea Generator** — Generates 3 tailored engineering semester blueprints.
  2. **Smart Project Recommendations** — Matches your skills & interests against live database projects.
  3. **AI Teammate Matcher** — Ranks compatible student profiles for your project roles.
  4. **Project Description Generator** — Converts rough notes into structured technical specs.
  5. **AI Project Reviewer** — Scores readiness and highlights architecture gaps & security checks.
  6. **Stateful Engineering Mentor Chat** — Multi-turn architecture & debugging assistant.
- **Collaboration Hub (`/collaboration`)**: Manage incoming/outgoing team requests, access team channels, and browse the student directory.
- **Real-Time Messages (`/messages`)**: Direct student messages and project team channels powered by Supabase Realtime.
- **Student Profiles (`/profile`)**: Showcase university, major, bio, skills, interests, achievements, uploaded projects, and collaboration history, plus avatar uploads and settings.
- **Admin Dashboard (`/admin`)**: Review reported projects, toggle featured projects, moderate listings, verify users, and manage roles/suspensions.

---

## Local Setup

### 1. Install Dependencies

```bash
cd techvault
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in:

- `NEXT_PUBLIC_SUPABASE_URL`: Your Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Your Supabase public `anon` key
- `GEMINI_API_KEY`: Your Google AI Studio Gemini API key (keep server-side only; never prefix with `NEXT_PUBLIC_`)
- `GEMINI_MODEL`: Defaults to `gemini-4-hydrogen` (or set `AI_PROVIDER=openai` and `OPENAI_API_KEY` if preferred)

### 3. Initialize Supabase Database & Storage

1. Open your **Supabase Dashboard -> SQL Editor**.
2. Paste and run the full contents of [`supabase/schema.sql`](./supabase/schema.sql).
   - Creates all tables (`profiles`, `projects`, `project_files`, `saved_projects`, `project_members`, `collaboration_requests`, `project_comments`, `project_tasks`, `project_reports`, `conversations`, `conversation_participants`, `messages`, `ai_interactions`).
   - Enables Row Level Security (RLS), triggers, atomic RPCs, Realtime on `messages`, and Storage buckets (`project-files`, `avatars`).
3. Sign up your first account in the app (or click **Load Sample Projects** inside `/dashboard` after signing in, or run [`supabase/seed.sql`](./supabase/seed.sql)).
4. Optional: To grant yourself Admin Dashboard access, run in Supabase SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'your-email@university.edu';
   ```

### 4. Run Locally & Verify

```bash
npm run dev
```

Verification commands:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

---

## GitHub & Vercel Deployment

1. **Push to GitHub**:
   - Initialize or commit inside your repository and push to a GitHub branch (`main`).
   - Ensure `.env.local` is never committed (already ignored in `.gitignore`).
2. **Import into Vercel**:
   - Go to **Vercel -> Add New Project** and import your GitHub repository.
   - Set **Root Directory** to `techvault` (if deploying from the parent repository containing `techvault/`).
3. **Add Vercel Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `AI_PROVIDER=gemini`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL=gemini-4-hydrogen`
   - `NEXT_PUBLIC_APP_URL=https://your-techvault-app.vercel.app`
4. **Update Supabase Auth Redirect URLs**:
   - In **Supabase Dashboard -> Authentication -> URL Configuration**, set **Site URL** to `https://your-techvault-app.vercel.app` and add your Vercel domain to **Redirect URLs**.
5. **Deploy**: Click **Deploy** — Vercel will automatically redeploy on every push to `main`.
