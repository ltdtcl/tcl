import { createClient } from "@/lib/supabase/server";

export const HOME_HERO_KEY = "home_hero_photo";

/** Id of the gallery photo chosen for the home page banner (null when none, or before site-settings.sql has run). */
export async function getHomeHeroId(): Promise<string | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("site_settings").select("value").eq("key", HOME_HERO_KEY).maybeSingle();
    return data?.value ?? null;
  } catch {
    return null;
  }
}

/** The chosen banner photo with a signed URL, or null (the banner then keeps its gradient only). */
export async function getHomeHeroPhoto(): Promise<{ id: string; url: string } | null> {
  const id = await getHomeHeroId();
  if (!id) return null;
  try {
    const supabase = await createClient();
    const { data: row } = await supabase.from("gallery_photos").select("id,storage_path").eq("id", id).eq("status", "approved").maybeSingle();
    if (!row) return null;
    const { data: signed } = await supabase.storage.from("tcl-gallery").createSignedUrl(row.storage_path, 3600);
    return signed?.signedUrl ? { id: row.id, url: signed.signedUrl } : null;
  } catch {
    return null;
  }
}
