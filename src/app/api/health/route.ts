import { NextResponse } from "next/server";
import {
  getActiveAiModel,
  isAiConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

export async function GET() {
  const ai = getActiveAiModel();
  return NextResponse.json({
    ok: true,
    supabaseConfigured: isSupabaseConfigured(),
    aiConfigured: isAiConfigured(),
    aiProvider: ai.provider,
    aiModel: ai.model,
    timestamp: new Date().toISOString(),
  });
}
