import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceKey } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Temporary diagnostic: open /api/photo-check on the phone to see why photos are not shown. Delete this file afterwards. */
async function probe(label: string, sb: Awaited<ReturnType<typeof createClient>>) {
  const out: Record<string, unknown> = { client: label };
  try {
    const { data, error } = await sb.from("gallery_photos").select("id,storage_path").eq("status", "approved").limit(1);
    out.photoRows = data?.length ?? 0;
    out.photoError = error?.message ?? null;
    if (data?.length) {
      const { data: signed, error: e2 } = await sb.storage.from("tcl-gallery").createSignedUrl(data[0].storage_path, 60);
      out.signedUrl = Boolean(signed?.signedUrl);
      out.signedError = e2?.message ?? null;
    }
    const { data: set, error: e3 } = await sb.from("site_settings").select("key").eq("key", "home_hero_photo").limit(1);
    out.bannerSetting = set?.length ?? 0;
    out.settingError = e3?.message ?? null;
  } catch (e) {
    out.exception = e instanceof Error ? e.message : String(e);
  }
  return out;
}

export async function GET() {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  const result: Record<string, unknown>[] = [{ signedIn: Boolean(user), serviceKeyPresent: hasServiceKey() }, await probe("session", session)];
  if (hasServiceKey()) {
    try { result.push(await probe("service-role", createAdminClient() as unknown as typeof session)); } catch (e) { result.push({ client: "service-role", exception: e instanceof Error ? e.message : String(e) }); }
  }
  return NextResponse.json(result);
}
