"use server";
import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { HOME_HERO_KEY } from "@/lib/site-settings";

export type HomePhotoResult = { ok: boolean; error?: string };

/** Show a photo in the home page banner (one at a time), or pass null to remove it. Admin and HR only. */
export async function setHomePhoto(photoId: string | null): Promise<HomePhotoResult> {
  const session = await getViewer();
  if (!session) return { ok: false, error: "Your session has expired. Please sign in again." };
  const { supabase, viewer } = session;
  if (!viewer.canShare) return { ok: false, error: "Only an administrator or HR can choose the home page photo." };

  const missing = (m: string) => /could not find the table|schema cache|does not exist/i.test(m)
    ? "Database not up to date: run supabase/site-settings.sql in the Supabase SQL Editor." : m;

  if (photoId === null) {
    const { error } = await supabase.from("site_settings").delete().eq("key", HOME_HERO_KEY);
    if (error) return { ok: false, error: missing(error.message) };
  } else {
    const { data: photo } = await supabase.from("gallery_photos").select("id").eq("id", photoId).eq("status", "approved").maybeSingle();
    if (!photo) return { ok: false, error: "This photo is not available." };
    const { data, error } = await supabase.from("site_settings")
      .upsert({ key: HOME_HERO_KEY, value: photoId, updated_at: new Date().toISOString(), updated_by: viewer.id }, { onConflict: "key" })
      .select("key");
    if (error) return { ok: false, error: missing(error.message) };
    if (!data?.length) return { ok: false, error: "The change was refused by the database. Has supabase/site-settings.sql been run?" };
  }

  revalidatePath("/");
  return { ok: true };
}
