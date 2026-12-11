import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { getCurrentUserContext } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import "./globals.css";

export const metadata: Metadata = {
  title: "TechVault — AI-Powered Engineering Project Collaboration Platform",
  description:
    "Open-source university engineering platform for sharing hardware and software projects, finding teammates, managing tasks, and generating ideas with Gemini AI.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { user, profile } = await getCurrentUserContext();
  const supabaseReady = isSupabaseConfigured();

  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#050a18] text-slate-100">
        <Navbar
          userEmail={user?.email ?? null}
          profile={profile}
          supabaseConfigured={supabaseReady}
        />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
