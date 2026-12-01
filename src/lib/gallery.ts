import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasServiceKey } from "@/lib/supabase/admin";

type Sb = Awaited<ReturnType<typeof createClient>>;

/**
 * Photos are read first with the visitor's own session (works for signed-in people), then, if that returns
 * nothing (visitors who are not signed in are blocked by Row Level Security), with the service-role client
 * when SUPABASE_SERVICE_ROLE_KEY is set. Only approved photos are ever read here.
 */
async function firstWithData<T>(run: (sb: Sb) => Promise<T | null>): Promise<T | null> {
  const clients: Sb[] = [await createClient()];
  if (hasServiceKey()) { try { clients.push(createAdminClient() as unknown as Sb); } catch { /* ignore */ } }
  for (const sb of clients) {
    try { const r = await run(sb); if (r) return r; } catch { /* try the next client */ }
  }
  return null;
}

export type GalleryPhoto = { id: string; url?: string; caption: string | null; title: string | null; category: string | null };
type Ev = { title: string | null; category: string | null };
type Row = { id: string; storage_path: string; caption: string | null; gallery_events: Ev | Ev[] | null };

export async function getApprovedPhotos(limit?: number): Promise<GalleryPhoto[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return [];
  const res = await firstWithData(async (supabase) => {
    let query = supabase
      .from("gallery_photos")
      .select("id,storage_path,caption,created_at,gallery_events(title,category,event_date)")
      .eq("status", "approved")
      .order("created_at", { ascending: false });
    if (limit) query = query.limit(limit);
    const { data } = await query;
    const rows = (data ?? []) as unknown as Row[];
    if (!rows.length) return null;
    const { data: urls } = await supabase.storage.from("tcl-gallery").createSignedUrls(rows.map((r) => r.storage_path), 3600);
    if (!urls?.some((u) => u.signedUrl)) return null; // links not allowed for this client: try the next one
    return rows.map((r, i) => {
      const ev = Array.isArray(r.gallery_events) ? r.gallery_events[0] : r.gallery_events;
      return { id: r.id, url: urls?.[i]?.signedUrl ?? undefined, caption: r.caption, title: ev?.title ?? null, category: ev?.category ?? null };
    });
  });
  return res ?? [];
}

// ---------------------------------------------------------------------------
// Events: the gallery shows one card per event, with its photos on a detail page.
// ---------------------------------------------------------------------------
export const GENERAL_EVENT = "general"; // published photos that belong to no event

export type GalleryEvent = {
  id: string;
  title: string;
  category: string | null;
  date: string | null; // YYYY-MM-DD
  description: string | null;
  cover?: string;
  count: number;
};
export type EventDetail = Omit<GalleryEvent, "cover"> & { photos: { id: string; url?: string }[] };

type EvFull = { id: string; title: string | null; category: string | null; event_date: string | null; description: string | null; created_at: string | null };
type EventRow = { id: string; storage_path: string; event_id: string | null; created_at: string; gallery_events: EvFull | EvFull[] | null };

const SELECT = "id,storage_path,event_id,created_at,gallery_events(id,title,category,event_date,description,created_at)";
const hasEnv = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);

function toEvent(id: string, rows: EventRow[]): GalleryEvent & { sortKey: string } {
  const ev = one(rows[0].gallery_events);
  return {
    id,
    title: ev?.title || "TCL moments",
    category: ev?.category ?? null,
    date: ev?.event_date ?? null,
    description: ev?.description ?? null,
    count: rows.length,
    sortKey: ev?.event_date ?? ev?.created_at ?? rows[0].created_at,
  };
}

/** Events that have at least one published photo, newest first, each with a cover photo. */
export async function getApprovedEvents(): Promise<GalleryEvent[]> {
  if (!hasEnv()) return [];
  const res = await firstWithData(async (supabase) => {
    const { data } = await supabase.from("gallery_photos").select(SELECT).eq("status", "approved").order("created_at", { ascending: true });
    const rows = (data ?? []) as unknown as EventRow[];
    const groups = new Map<string, EventRow[]>();
    for (const r of rows) groups.set(r.event_id ?? GENERAL_EVENT, [...(groups.get(r.event_id ?? GENERAL_EVENT) ?? []), r]);

    const events = [...groups].map(([id, g]) => ({ ev: toEvent(id, g), cover: g[0].storage_path }))
      .sort((a, b) => b.ev.sortKey.localeCompare(a.ev.sortKey));
    if (!events.length) return null;

    const { data: urls } = await supabase.storage.from("tcl-gallery").createSignedUrls(events.map((e) => e.cover), 3600);
    if (!urls?.some((u) => u.signedUrl)) return null;
    return events.map(({ ev, cover }, i) => {
      const { sortKey: _sortKey, ...rest } = ev;
      void _sortKey; void cover;
      return { ...rest, cover: urls?.[i]?.signedUrl ?? undefined };
    });
  });
  return res ?? [];
}

/** One event with all its published photos, or null if it has none. */
export async function getEventDetail(id: string): Promise<EventDetail | null> {
  if (!hasEnv()) return null;
  const isGeneral = id === GENERAL_EVENT;
  if (!isGeneral && !/^[0-9a-f-]{36}$/i.test(id)) return null;
  return firstWithData(async (supabase) => {
    let q = supabase.from("gallery_photos").select(SELECT).eq("status", "approved").order("created_at", { ascending: true });
    q = isGeneral ? q.is("event_id", null) : q.eq("event_id", id);
    const { data } = await q;
    const rows = (data ?? []) as unknown as EventRow[];
    if (!rows.length) return null;

    const { data: urls } = await supabase.storage.from("tcl-gallery").createSignedUrls(rows.map((r) => r.storage_path), 3600);
    if (!urls?.some((u) => u.signedUrl)) return null;
    const { sortKey: _s, ...ev } = toEvent(id, rows);
    void _s;
    return { ...ev, photos: rows.map((r, i) => ({ id: r.id, url: urls?.[i]?.signedUrl ?? undefined })) };
  });
}
