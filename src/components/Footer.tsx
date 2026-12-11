import Link from "next/link";
import { TechVaultLogo } from "./TechVaultLogo";

export function Footer() {
  return (
    <footer className="border-t border-blue-500/15 bg-[#040814] py-10 mt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <TechVaultLogo size={28} />
          <p className="mt-3 max-w-md text-xs leading-relaxed text-slate-400">
            TechVault connects engineering students, university societies, and
            open-source builders with AI-guided ideation, team formation, and
            real-time collaboration.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-6 text-xs font-medium text-slate-400">
          <Link href="/explore" className="hover:text-sky-400 transition-colors">
            Explore Projects
          </Link>
          <Link href="/upload" className="hover:text-sky-400 transition-colors">
            Upload Project
          </Link>
          <Link
            href="/ai-assistant"
            className="hover:text-sky-400 transition-colors"
          >
            AI Assistant
          </Link>
          <Link
            href="/collaboration"
            className="hover:text-sky-400 transition-colors"
          >
            Collaboration Hub
          </Link>
          <Link
            href="/dashboard"
            className="hover:text-sky-400 transition-colors"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </footer>
  );
}
