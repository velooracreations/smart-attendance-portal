import { NextResponse } from "next/server";
import { isServerSupabaseConfigured } from "@/lib/supabase/server";
import { getTodayISTDate, formatIST } from "@/lib/calculations/ist-time";

export async function GET() {
  const now = new Date();
  return NextResponse.json({
    status: "ok",
    timezone: "Asia/Kolkata",
    istDate: getTodayISTDate(now),
    istTimestamp: formatIST(now),
    supabaseConfigured: isServerSupabaseConfigured(),
    googleMapsConfigured: Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY),
  });
}
