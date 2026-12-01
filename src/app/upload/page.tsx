import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";
import { TeamUpload } from "@/components/team-upload";
import { MyEvents, type MyEvent } from "@/components/my-events";
import { isDefaultCategory, mergeCategories } from "@/lib/gallery-rules";
import { getHomeHeroId } from "@/lib/site-settings";

export const metadata = { title: "Share an event | TCL" };

type EventRow = { id: string; title: string; category: string | null; event_date: string | null; description: string | null };
type PhotoRow = { id: string; storage_path: string; event_id: string | null; uploaded_by: string | null };

export default async function UploadPage() {
  const { viewer, supabase } = await requireViewer("/upload");
  if (!viewer.canShare) return <Restricted what="photo sharing" />;

  // Custom categories: the managed list (gallery_categories, once gallery-manage.sql has run)
  // plus any category already used by an event. The built-in ones are not listed here.
  const { data: tableRows } = await supabase.from("gallery_categories").select("name").limit(500);
  const { data: catRows } = await supabase.from("gallery_events").select("category").limit(1000);
  const categories = mergeCategories(
    (tableRows ?? []).map((r: { name: string | null }) => r.name ?? ""),
    (catRows ?? []).map((r: { category: string | null }) => r.category ?? ""),
  ).filter((c) => !isDefaultCategory(c));

  // "My events": every event in which I uploaded at least one photo.
  const { data: mine } = await supabase.from("gallery_photos").select("event_id").eq("uploaded_by", viewer.id).not("event_id", "is", null);
  const eventIds = [...new Set((mine ?? []).map((r: { event_id: string | null }) => r.event_id).filter((x): x is string => Boolean(x)))];

  let events: MyEvent[] = [];
  if (eventIds.length) {
    const [{ data: evRows }, { data: photoRows }] = await Promise.all([
      supabase.from("gallery_events").select("id,title,category,event_date,description").in("id", eventIds),
      supabase.from("gallery_photos").select("id,storage_path,event_id,uploaded_by").in("event_id", eventIds).order("created_at", { ascending: true }),
    ]);
    const photos = (photoRows ?? []) as PhotoRow[];
    const { data: urls } = photos.length ? await supabase.storage.from("tcl-gallery").createSignedUrls(photos.map((p) => p.storage_path), 3600) : { data: [] };

    events = ((evRows ?? []) as EventRow[])
      .map((ev) => ({
        ...ev,
        photos: photos
          .map((p, i) => ({ p, url: urls?.[i]?.signedUrl ?? undefined }))
          .filter(({ p }) => p.event_id === ev.id)
          .map(({ p, url }) => ({ id: p.id, storage_path: p.storage_path, url, canDelete: p.uploaded_by === viewer.id || viewer.isAdmin })),
      }))
      .sort((a, b) => (b.event_date ?? "").localeCompare(a.event_date ?? ""));
  }

  return <main className="min-h-[75vh] bg-mist py-10 sm:py-16"><div className="container grid max-w-2xl gap-8">
    <div><Link href="/hr" className="btn btn-outline btn-sm"><ArrowLeft size={14} />Human resources</Link></div>
    <TeamUpload categories={categories} />
    <MyEvents events={events} categories={categories} homePhotoId={await getHomeHeroId()} />
  </div></main>;
}
