import { createClient } from "@/lib/supabase/server";
import { CAREER_COLUMNS, type Career } from "@/lib/career-rules";

/** Open positions for the public Careers page. Returns [] when the table does not exist yet. */
export async function getOpenCareers(): Promise<Career[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return [];
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("careers").select(CAREER_COLUMNS).eq("is_open", true).order("created_at", { ascending: false });
    return (data ?? []) as Career[];
  } catch {
    return [];
  }
}
