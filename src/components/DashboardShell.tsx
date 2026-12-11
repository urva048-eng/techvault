import { Suspense } from "react";
import { Sidebar } from "./Sidebar";

interface DashboardShellProps {
  children: React.ReactNode;
  isStaff?: boolean;
}

export function DashboardShell({ children, isStaff = false }: DashboardShellProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <Suspense
          fallback={
            <div className="w-full lg:w-64 h-72 rounded-2xl border border-blue-500/15 bg-[#0b142b]/60 animate-pulse" />
          }
        >
          <Sidebar isStaff={isStaff} />
        </Suspense>
        <div className="w-full min-w-0 flex-1 space-y-6">{children}</div>
      </div>
    </div>
  );
}
