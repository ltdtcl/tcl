"use client";
import { useMemo, useState } from "react";
import { Pencil, Star, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DESC_MAX, DESC_MIN, EVENT_CATEGORIES, MAX_PHOTO_MB, TITLE_MAX, validateEventInput, validatePhoto } from "@/lib/gallery-rules";
import { fmtDay, todayLocal } from "@/lib/time";

export type AdminEvent = { id: string; title: string; category: string | null; event_date: string | null; description: string | null; created_at: string; cover_path: string | null };
export type AdminPhoto = { id: string; storage_path: string; status: "pending" | "approved" | "rejected"; event_id: string | null; caption: string | null; created_at: string; url?: string };
type Status = AdminPhoto["status"];

const NONE = "none";

export function AdminGallery({ events: initialEvents, photos: initialPhotos }: { events: AdminEvent[]; photos: AdminPhoto[] }) {
  const supabase = useMemo(() => createClient(), []);
  const today = todayLocal();
  const [events, setEvents] = useState(initialEvents);
  const [photos, setPhotos] = useState(initialPhotos);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editingPhoto, setEditingPhoto] = useState<string | null>(null);

  // create-event form
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(EVENT_CATEGORIES[0]);
  const [date, setDate] = useState(today);
  const [description, setDescription] = useState("");
  // add-photos form
  const [eventId, setEventId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  async function createEvent(e: React.FormEvent) {
    e.preventDefault();
    const problem = validateEventInput({ title, description, date, today });
    if (problem) return setMessage(problem);
    const { data, error } = await supabase.from("gallery_events").insert({ title: title.trim(), category, event_date: date, description: description.trim() }).select().single();
    if (error) return setMessage(error.message);
    setEvents([data as AdminEvent, ...events]);
    setTitle(""); setDescription("");
    setMessage("Event created. You can now add photos to it.");
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!files.length) return setMessage("Choose at least one image.");
    setBusy(true); setMessage("");
    const { data: { user } } = await supabase.auth.getUser();
    let count = 0;
    for (const file of files) {
      const bad = validatePhoto(file);
      if (bad) { setMessage(bad); continue; }
      const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const { error: upErr } = await supabase.storage.from("tcl-gallery").upload(path, file, { contentType: file.type });
      if (upErr) { setMessage(upErr.message); continue; }
      const { error: rowErr } = await supabase.from("gallery_photos").insert({ event_id: eventId || null, storage_path: path, caption: null, uploaded_by: user?.id, status: "approved" });
      if (rowErr) { await supabase.storage.from("tcl-gallery").remove([path]); setMessage(rowErr.message); } else count++;
    }
    setBusy(false);
    if (count) { setMessage(`${count} photo(s) uploaded and published.`); window.location.reload(); }
  }


  async function removePhotos(list: AdminPhoto[]) {
    const { error } = await supabase.storage.from("tcl-gallery").remove(list.map((p) => p.storage_path));
    if (error) { setMessage(error.message); return false; }
    const { error: dbError } = await supabase.from("gallery_photos").delete().in("id", list.map((p) => p.id));
    if (dbError) { setMessage(dbError.message); return false; }
    const ids = new Set(list.map((p) => p.id));
    setPhotos((ps) => ps.filter((p) => !ids.has(p.id)));
    return true;
  }

  async function deletePhoto(p: AdminPhoto) {
    if (!confirm("Delete this photo permanently?")) return;
    if (await removePhotos([p])) await clearCoverIf(p.storage_path);
  }

  /** Forget the cover of any event that points to this file (deleted, moved or replaced). */
  async function clearCoverIf(path: string, replacement: string | null = null) {
    const owner = events.find((ev) => ev.cover_path === path);
    if (!owner) return;
    const { error } = await supabase.from("gallery_events").update({ cover_path: replacement }).eq("id", owner.id);
    if (error) return setMessage(error.message);
    setEvents((es) => es.map((x) => (x.id === owner.id ? { ...x, cover_path: replacement } : x)));
  }

  async function setCover(ev: AdminEvent, p: AdminPhoto) {
    if (p.status !== "approved") return setMessage("Only an approved photo can be the cover.");
    const { error } = await supabase.from("gallery_events").update({ cover_path: p.storage_path }).eq("id", ev.id);
    if (error) return setMessage(error.message);
    setEvents((es) => es.map((x) => (x.id === ev.id ? { ...x, cover_path: p.storage_path } : x)));
    setMessage(`Cover updated for “${ev.title}”.`);
  }

  async function savePhoto(p: AdminPhoto, form: FormData) {
    setMessage("");
    const caption = String(form.get("caption") ?? "").trim() || null;
    const event_id = String(form.get("event_id") ?? "") || null;
    const status = String(form.get("status")) as Status;
    const file = form.get("file");
    const replacement = file instanceof File && file.size > 0 ? file : null;

    let storage_path = p.storage_path;
    if (replacement) {
      const bad = validatePhoto(replacement);
      if (bad) return setMessage(bad);
      storage_path = `${crypto.randomUUID()}-${replacement.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const { error: upErr } = await supabase.storage.from("tcl-gallery").upload(storage_path, replacement, { contentType: replacement.type });
      if (upErr) return setMessage(upErr.message);
    }

    const { error } = await supabase.from("gallery_photos").update({ caption, event_id, status, storage_path }).eq("id", p.id);
    if (error) {
      if (replacement) await supabase.storage.from("tcl-gallery").remove([storage_path]); // do not leave an orphan file
      return setMessage(error.message);
    }

    let url = p.url;
    if (replacement) {
      await supabase.storage.from("tcl-gallery").remove([p.storage_path]);
      const { data } = await supabase.storage.from("tcl-gallery").createSignedUrl(storage_path, 3600);
      url = data?.signedUrl;
    }
    // Keep the event cover consistent: follow a replaced file, drop it if the photo left its event.
    if (p.event_id === event_id) { if (replacement) await clearCoverIf(p.storage_path, storage_path); }
    else await clearCoverIf(p.storage_path);

    setPhotos((ps) => ps.map((x) => (x.id === p.id ? { ...x, caption, event_id, status, storage_path, url } : x)));
    setEditingPhoto(null);
    setMessage("Photo updated.");
  }

  async function deleteEvent(ev: AdminEvent) {
    const own = photos.filter((p) => p.event_id === ev.id);
    if (!confirm(`Delete “${ev.title}” and its ${own.length} photo(s) permanently?`)) return;
    if (own.length && !(await removePhotos(own))) return;
    const { error } = await supabase.from("gallery_events").delete().eq("id", ev.id);
    if (error) return setMessage(error.message);
    setEvents((es) => es.filter((x) => x.id !== ev.id));
  }

  async function saveEdit(ev: AdminEvent, form: FormData) {
    const next = { title: String(form.get("title")).trim(), category: String(form.get("category")), event_date: String(form.get("date")), description: String(form.get("description")).trim() };
    const problem = validateEventInput({ title: next.title, description: next.description, date: next.event_date, today });
    if (problem) return setMessage(problem);
    const { error } = await supabase.from("gallery_events").update(next).eq("id", ev.id);
    if (error) return setMessage(error.message);
    setEvents((es) => es.map((x) => (x.id === ev.id ? { ...x, ...next } : x)));
    setEditing(null); setMessage("");
  }

  const groups = [...events.map((ev) => ({ ev, id: ev.id })), { ev: null, id: NONE }]
    .map((g) => ({ ...g, list: photos.filter((p) => (g.ev ? p.event_id === g.id : !p.event_id)) }))
    .filter((g) => g.ev || g.list.length);
  const dlen = description.trim().length;

  return <div className="grid gap-7 lg:grid-cols-[.85fr_1.15fr] lg:items-start">
    <div className="grid content-start gap-6">
      <section className="card p-6">
        <h2 className="text-xl font-bold">Create an event</h2>
        <form onSubmit={createEvent} className="mt-5 grid gap-3">
          <input required maxLength={TITLE_MAX} placeholder="Event title" value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
          <div className="grid grid-cols-2 gap-3">
            <input type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} className="input" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="input">{EVENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </div>
          <textarea placeholder={`Short description (${DESC_MIN}–${DESC_MAX} characters)`} value={description} onChange={(e) => setDescription(e.target.value)} className="input !min-h-[90px]" />
          <p className={`text-right text-xs font-semibold ${dlen >= DESC_MIN && dlen <= DESC_MAX ? "text-emerald-600" : "text-slate-400"}`}>{dlen}/{DESC_MAX}</p>
          <button className="btn btn-primary">Create event</button>
        </form>
      </section>

      <section className="card p-6">
        <h2 className="text-xl font-bold">Add photos to an event</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">JPG, PNG or WebP · up to {MAX_PHOTO_MB} MB each. Photos are published immediately. HR team members can also submit whole events from the portal.</p>
        <form onSubmit={upload} className="mt-5 grid gap-3">
          <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="input">
            <option value="">No event</option>
            {events.map((ev) => <option value={ev.id} key={ev.id}>{ev.title}</option>)}
          </select>
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className="input !border-dashed" />
          {files.length > 0 && <p className="text-sm text-slate-500">{files.length} file(s) selected</p>}
          <button disabled={busy} className="btn btn-primary">{busy ? "Uploading…" : "Upload photos"}</button>
        </form>
      </section>
      {message && <p role="status" className="rounded-xl bg-blue-50 p-4 text-sm text-blue-800">{message}</p>}
    </div>

    <section className="card p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Events and photos</h2>
      </div>

      <div className="mt-5 grid gap-5">
        {groups.length === 0 && <p className="py-10 text-center text-sm text-slate-500">No events yet.</p>}
        {groups.map(({ ev, id, list }) => {
          return <div key={id} className="rounded-2xl border border-line p-4">
            {ev && editing === ev.id ? <form action={(f) => saveEdit(ev, f)} className="grid gap-2">
              <input name="title" defaultValue={ev.title} required maxLength={TITLE_MAX} className="input" />
              <div className="grid grid-cols-2 gap-2">
                <input name="date" type="date" defaultValue={ev.event_date ?? today} max={today} required className="input" />
                <select name="category" defaultValue={ev.category ?? EVENT_CATEGORIES[0]} className="input">{EVENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
              </div>
              <textarea name="description" defaultValue={ev.description ?? ""} className="input !min-h-[80px]" />
              <div className="flex gap-2"><button className="btn btn-dark btn-sm">Save</button><button type="button" onClick={() => setEditing(null)} className="btn btn-outline btn-sm">Cancel</button></div>
            </form> : <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words font-bold">{ev ? ev.title : "Photos without an event"}</p>
                {ev && <p className="mt-0.5 text-xs text-slate-500">{ev.category}{ev.event_date ? ` · ${fmtDay(ev.event_date, { day: "numeric", month: "short", year: "numeric" })}` : ""}</p>}
                {ev?.description ? <p className="mt-2 break-words text-sm leading-6 text-slate-600">{ev.description}</p> : ev && <p className="mt-2 text-sm text-amber-700">No description yet.</p>}
              </div>
              {ev && <div className="flex gap-1">
                <button onClick={() => setEditing(ev.id)} className="flex h-8 w-8 items-center justify-center rounded-full bg-mist text-slate-600 hover:text-ink" title="Edit"><Pencil size={14} /></button>
                <button onClick={() => deleteEvent(ev)} className="flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-700" title="Delete event"><Trash2 size={14} /></button>
              </div>}
            </div>}

            {list.length > 0 ? <>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">{list.length} photo(s)</span>

              </div>
              <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {list.map((p) => {
                  const isCover = Boolean(ev && ev.cover_path === p.storage_path);
                  return <li key={p.id} className={`group relative aspect-square overflow-hidden rounded-xl bg-sky ${isCover ? "ring-2 ring-brand ring-offset-2" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.url && <img src={p.url} alt={p.caption ?? ""} loading="lazy" className={`h-full w-full object-cover ${p.status === "approved" ? "" : "opacity-50"}`} />}
                    {isCover && <span className="absolute left-1 top-1 rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-white">Cover</span>}
                    {p.status !== "approved" && <span className="absolute right-1 top-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-semibold capitalize text-white">{p.status}</span>}
                    <span className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-ink/60 p-1 opacity-100 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                      {ev && <button onClick={() => setCover(ev, p)} title="Use as cover" className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-brand"><Star size={14} className={isCover ? "fill-current" : ""} /></button>}
                      <button onClick={() => setEditingPhoto(editingPhoto === p.id ? null : p.id)} title="Edit photo" className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-slate-700"><Pencil size={14} /></button>
                      <button onClick={() => deletePhoto(p)} title="Delete" className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-red-700"><Trash2 size={14} /></button>
                    </span>
                  </li>;
                })}
              </ul>
              {list.filter((p) => p.id === editingPhoto).map((p) => <form key={p.id} action={(f) => savePhoto(p, f)} className="mt-3 grid gap-2 rounded-xl bg-mist p-3">
                <p className="text-xs font-semibold text-slate-600">Edit photo</p>
                <input name="caption" defaultValue={p.caption ?? ""} maxLength={160} placeholder="Caption (optional)" className="input" />
                <div className="grid grid-cols-2 gap-2">
                  <select name="event_id" defaultValue={p.event_id ?? ""} className="input">
                    <option value="">No event</option>
                    {events.map((e) => <option value={e.id} key={e.id}>{e.title}</option>)}
                  </select>
                  <select name="status" defaultValue={p.status} className="input">
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <label className="text-xs text-slate-500">Replace the image (optional)
                  <input name="file" type="file" accept="image/jpeg,image/png,image/webp" className="input mt-1 !border-dashed" />
                </label>
                <div className="flex gap-2"><button className="btn btn-dark btn-sm">Save</button><button type="button" onClick={() => setEditingPhoto(null)} className="btn btn-outline btn-sm">Cancel</button></div>
              </form>)}
            </> : <p className="mt-3 text-xs text-slate-400">No photos yet.</p>}
          </div>;
        })}
      </div>
    </section>
  </div>;
}
