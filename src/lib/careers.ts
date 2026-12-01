import { createClient } from "@/lib/supabase/server";

export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Internship"] as const;
export const CAREER_TITLE_MAX = 120;
export const CAREER_DESC_MIN = 10;
export const CAREER_DESC_MAX = 5000;

export type Career = {
  id: string;
  title: string;
  department: string | null;
  location: string | null;
  employment_type: string | null;
  description: string;
  is_open: boolean;
  created_at: string;
};

export const CAREER_COLUMNS = "id,title,department,location,employment_type,description,is_open,created_at";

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
