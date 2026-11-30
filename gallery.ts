import { createClient } from "@/lib/supabase/server";

export type GalleryPhoto = { id: string; url?: string; caption: string | null; title: string | null; category: string | null };
type Ev = { title: string | null; category: string | null };
type Row = { id: string; storage_path: string; caption: string | null; gallery_events: Ev | Ev[] | null };

export async function getApprovedPhotos(limit?: number): Promise<GalleryPhoto[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return [];
  try {
    const supabase = await createClient();
    let query = supabase
      .from("gallery_photos")
      .select("id,storage_path,caption,created_at,gallery_events(title,category,event_date)")
      .eq("status", "approved")
      .order("created_at", { ascending: false });
    if (limit) query = query.limit(limit);
    const { data } = await query;
    const rows = (data ?? []) as unknown as Row[];
    if (!rows.length) return [];
    const { data: urls } = await supabase.storage.from("tcl-gallery").createSignedUrls(rows.map((r) => r.storage_path), 3600);
    return rows.map((r, i) => {
      const ev = Array.isArray(r.gallery_events) ? r.gallery_events[0] : r.gallery_events;
      return { id: r.id, url: urls?.[i]?.signedUrl ?? undefined, caption: r.caption, title: ev?.title ?? null, category: ev?.category ?? null };
    });
  } catch {
    return [];
  }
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

type EvFull = { id: string; title: string | null; category: string | null; event_date: string | null; description: string | null; created_at: string | null; cover_path: string | null };
type EventRow = { id: string; storage_path: string; event_id: string | null; created_at: string; gallery_events: EvFull | EvFull[] | null };

const SELECT = "id,storage_path,event_id,created_at,gallery_events(id,title,category,event_date,description,created_at,cover_path)";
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
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("gallery_photos").select(SELECT).eq("status", "approved").order("created_at", { ascending: true });
    const rows = (data ?? []) as unknown as EventRow[];
    const groups = new Map<string, EventRow[]>();
    for (const r of rows) groups.set(r.event_id ?? GENERAL_EVENT, [...(groups.get(r.event_id ?? GENERAL_EVENT) ?? []), r]);

    // Cover = the photo chosen by the team (events.cover_path), as long as it is still published
    // and belongs to this event; otherwise fall back to the first published photo.
    const events = [...groups].map(([id, g]) => {
      const chosen = one(g[0].gallery_events)?.cover_path;
      const cover = g.find((r) => r.storage_path === chosen)?.storage_path ?? g[0].storage_path;
      return { ev: toEvent(id, g), cover };
    })
      .sort((a, b) => b.ev.sortKey.localeCompare(a.ev.sortKey));
    if (!events.length) return [];

    const { data: urls } = await supabase.storage.from("tcl-gallery").createSignedUrls(events.map((e) => e.cover), 3600);
    return events.map(({ ev, cover }, i) => {
      const { sortKey: _sortKey, ...rest } = ev;
      void _sortKey; void cover;
      return { ...rest, cover: urls?.[i]?.signedUrl ?? undefined };
    });
  } catch {
    return [];
  }
}

/** One event with all its published photos, or null if it has none. */
export async function getEventDetail(id: string): Promise<EventDetail | null> {
  if (!hasEnv()) return null;
  const isGeneral = id === GENERAL_EVENT;
  if (!isGeneral && !/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const supabase = await createClient();
    let q = supabase.from("gallery_photos").select(SELECT).eq("status", "approved").order("created_at", { ascending: true });
    q = isGeneral ? q.is("event_id", null) : q.eq("event_id", id);
    const { data } = await q;
    const rows = (data ?? []) as unknown as EventRow[];
    if (!rows.length) return null;

    const { data: urls } = await supabase.storage.from("tcl-gallery").createSignedUrls(rows.map((r) => r.storage_path), 3600);
    const { sortKey: _s, ...ev } = toEvent(id, rows);
    void _s;
    return { ...ev, photos: rows.map((r, i) => ({ id: r.id, url: urls?.[i]?.signedUrl ?? undefined })) };
  } catch {
    return null;
  }
}
