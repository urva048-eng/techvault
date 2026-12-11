export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

  if (!url || !anonKey) return false;
  if (url.includes("your-project-id") || anonKey.includes("your-supabase-anon-key")) {
    return false;
  }
  return url.startsWith("https://") || url.startsWith("http://");
}

export function isAiConfigured(): boolean {
  const provider = (process.env.AI_PROVIDER ?? "gemini").toLowerCase();
  if (provider === "openai") {
    const key = process.env.OPENAI_API_KEY?.trim() ?? "";
    return Boolean(key && !key.includes("your-openai-api-key"));
  }
  const geminiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  return Boolean(geminiKey && !geminiKey.includes("your-gemini-api-key"));
}

export function getActiveAiModel(): { provider: "gemini" | "openai"; model: string } {
  const provider =
    (process.env.AI_PROVIDER ?? "gemini").toLowerCase() === "openai"
      ? "openai"
      : "gemini";
  if (provider === "openai") {
    return {
      provider,
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
    };
  }
  return {
    provider,
    model: process.env.GEMINI_MODEL?.trim() || "gemini-4-hydrogen",
  };
}

export function getAppUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
}
