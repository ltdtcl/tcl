import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceKey } from "@/lib/supabase/admin";

type Sb = Awaited<ReturnType<typeof createClient>>;

/**
 * The home banner is public. It is read first with the visitor's own session, then, if that returns nothing
 * (visitors who are not signed in can be blocked by Row Level Security), with the service-role client when
 * SUPABASE_SERVICE_ROLE_KEY is set.
 */
async function firstWithData<T>(run: (sb: Sb) => Promise<T | null>): Promise<T | null> {
  const clients: Sb[] = [await createClient()];
  if (hasServiceKey()) { try { clients.push(createAdminClient() as unknown as Sb); } catch { /* ignore */ } }
  for (const sb of clients) {
    try { const r = await run(sb); if (r) return r; } catch { /* try the next client */ }
  }
  return null;
}

export const HOME_HERO_KEY = "home_hero_photo";

/** Id of the gallery photo chosen for the home page banner (null when none, or before site-settings.sql has run). */
export async function getHomeHeroId(): Promise<string | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  return firstWithData(async (supabase) => {
    const { data } = await supabase.from("site_settings").select("value").eq("key", HOME_HERO_KEY).maybeSingle();
    return (data?.value as string | undefined) ?? null;
  });
}

/** The chosen banner photo with a signed URL, or null (the banner then keeps its gradient only). */
export async function getHomeHeroPhoto(): Promise<{ id: string; url: string } | null> {
  const id = await getHomeHeroId();
  if (!id) return null;
  return firstWithData(async (supabase) => {
    const { data: row } = await supabase.from("gallery_photos").select("id,storage_path").eq("id", id).eq("status", "approved").maybeSingle();
    if (!row) return null;
    const { data: signed } = await supabase.storage.from("tcl-gallery").createSignedUrl(row.storage_path, 3600);
    return signed?.signedUrl ? { id: row.id as string, url: signed.signedUrl } : null;
  });
}
