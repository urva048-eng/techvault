"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Compass,
  FolderGit2,
  LayoutDashboard,
  MessageSquare,
  PlusCircle,
  Settings,
  ShieldAlert,
  Sparkles,
  UserCircle,
  Users,
} from "lucide-react";

interface SidebarProps {
  isStaff?: boolean;
}

export function Sidebar({ isStaff = false }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab");

  const links = [
    {
      href: "/dashboard",
      label: "Overview",
      icon: LayoutDashboard,
      active: pathname === "/dashboard" && currentTab !== "projects",
    },
    {
      href: "/explore",
      label: "Explore Projects",
      icon: Compass,
      active: pathname.startsWith("/explore"),
    },
    {
      href: "/upload",
      label: "Upload Project",
      icon: PlusCircle,
      active: pathname.startsWith("/upload"),
    },
    {
      href: "/dashboard?tab=projects",
      label: "My Projects",
      icon: FolderGit2,
      active: pathname === "/dashboard" && currentTab === "projects",
    },
    {
      href: "/ai-assistant",
      label: "AI Assistant",
      icon: Sparkles,
      active: pathname.startsWith("/ai-assistant"),
    },
    {
      href: "/collaboration",
      label: "Collaboration",
      icon: Users,
      active: pathname.startsWith("/collaboration"),
    },
    {
      href: "/messages",
      label: "Messages",
      icon: MessageSquare,
      active: pathname.startsWith("/messages"),
    },
    {
      href: "/profile",
      label: "My Profile",
      icon: UserCircle,
      active: pathname === "/profile" && currentTab !== "settings",
    },
    {
      href: "/profile?tab=settings",
      label: "Settings",
      icon: Settings,
      active: pathname === "/profile" && currentTab === "settings",
    },
  ];

  return (
    <aside className="w-full lg:w-64 shrink-0">
      <div className="rounded-2xl border border-blue-500/15 bg-[#0b142b]/85 p-3 backdrop-blur">
        <div className="px-3 py-2 text-[11px] font-mono uppercase tracking-widest text-slate-400">
          Workspace Navigation
        </div>
        <nav className="mt-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  item.active
                    ? "bg-gradient-to-r from-blue-600/25 to-sky-500/10 text-sky-300 border border-blue-500/30 shadow-sm"
                    : "text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    item.active ? "text-sky-400" : "text-slate-400"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          {isStaff && (
            <Link
              href="/admin"
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                pathname.startsWith("/admin")
                  ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                  : "text-purple-300/90 hover:bg-purple-500/10 border border-transparent"
              }`}
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Admin Panel</span>
            </Link>
          )}
        </nav>
      </div>
    </aside>
  );
}
