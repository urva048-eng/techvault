import Link from "next/link";
import { AlertTriangle, Terminal } from "lucide-react";

export function SupabaseSetupCard({
  feature = "this workspace",
}: {
  feature?: string;
}) {
  return (
    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-slate-200">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
        <div className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-amber-200">
              Supabase Setup Required for {feature}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Connect your Supabase project to enable real authentication,
              PostgreSQL persistence, file storage, and real-time messaging.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#050a18] p-4 font-mono text-xs text-slate-300 space-y-1.5">
            <div className="flex items-center gap-2 text-sky-300">
              <Terminal className="h-3.5 w-3.5" />
              <span>Quick Setup Steps</span>
            </div>
            <p>1. Copy techvault/.env.example to techvault/.env.local</p>
            <p>
              2. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and
              GEMINI_API_KEY
            </p>
            <p>
              3. Run techvault/supabase/schema.sql inside your Supabase SQL
              Editor
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <Link
              href="/explore"
              className="rounded-lg bg-blue-600 px-3.5 py-2 font-semibold text-white hover:bg-blue-500 transition-colors"
            >
              Browse Showcase Preview
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
