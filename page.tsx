import Link from "next/link";
import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";
import { AdminGallery, type AdminEvent, type AdminPhoto } from "@/components/admin-gallery";

export const metadata = { title: "Gallery manager | TCL" };

export default async function Admin() {
  const { supabase, viewer } = await requireViewer("/admin");
  if (!viewer.isAdmin) return <Restricted what="the gallery manager" />;

  const { data: events } = await supabase.from("gallery_events").select("id,title,category,event_date,description,created_at,cover_path").order("created_at", { ascending: false });
  const { data: photos } = await supabase.from("gallery_photos").select("id,storage_path,status,event_id,caption,created_at").order("created_at", { ascending: false }).limit(300);

  // Signed URLs so the moderator can actually see the photos before approving them.
  const rows = (photos ?? []) as Omit<AdminPhoto, "url">[];
  const { data: urls } = rows.length ? await supabase.storage.from("tcl-gallery").createSignedUrls(rows.map((p) => p.storage_path), 3600) : { data: [] };
  const withUrls: AdminPhoto[] = rows.map((p, i) => ({ ...p, url: urls?.[i]?.signedUrl ?? undefined }));

  return <main className="min-h-screen bg-[#F5F8FC] py-12"><div className="container">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">TCL administration</p>
        <h1 className="mt-2 text-4xl font-bold">Gallery manager</h1>
        <p className="mt-2 text-slate-600">Welcome {viewer.name}. Manage published events and photos on the website.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/admin/users" className="btn btn-primary">Manage users</Link>
        <Link href="/portal" className="btn btn-outline">Team portal</Link>
        <form action="/auth/signout" method="post"><button className="btn btn-outline">Sign out</button></form>
      </div>
    </div>
    <AdminGallery events={(events ?? []) as AdminEvent[]} photos={withUrls} />
  </div></main>;
}
