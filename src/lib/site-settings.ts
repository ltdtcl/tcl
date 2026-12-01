import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceKey } from "@/lib/supabase/admin";

/**
 * The home banner is public: visitors who are not signed in (most phones) must see it too.
 * Row Level Security / storage policies often only allow signed-in users, which made the photo
 * appear on the computer (signed in) but not on a phone. So the server reads this one admin-chosen
 * photo with the service-role client when SUPABASE_SERVICE_ROLE_KEY is set, and falls back to the normal client.
 */
async function reader() {
  if (hasServiceKey()) {
    try { return createAdminClient(); } catch { /* fall back below */ }
  }
  return createClient();
}

export const HOME_HERO_KEY = "home_hero_photo";

/** Id of the gallery photo chosen for the home page banner (null when none, or before site-settings.sql has run). */
export async function getHomeHeroId(): Promise<string | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  try {
    const supabase = await reader();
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
    const supabase = await reader();
    const { data: row } = await supabase.from("gallery_photos").select("id,storage_path").eq("id", id).eq("status", "approved").maybeSingle();
    if (!row) return null;
    const { data: signed } = await supabase.storage.from("tcl-gallery").createSignedUrl(row.storage_path, 3600);
    return signed?.signedUrl ? { id: row.id, url: signed.signedUrl } : null;
  } catch {
    return null;
  }
}
