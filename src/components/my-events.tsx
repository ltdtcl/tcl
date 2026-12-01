"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Home, ImagePlus, Pencil, Trash2 } from "lucide-react";
import { setHomePhoto } from "@/app/upload/actions";
import { createClient } from "@/lib/supabase/client";
import { CategorySelect } from "@/components/category-select";
import { DESC_MAX, DESC_MIN, EVENT_CATEGORIES, MAX_PHOTOS, MAX_PHOTO_MB, TITLE_MAX, validateEventInput, validatePhoto } from "@/lib/gallery-rules";
import { fmtDay, todayLocal } from "@/lib/time";

export type MyPhoto = { id: string; storage_path: string; url?: string; canDelete: boolean };
export type MyEvent = { id: string; title: string; category: string | null; event_date: string | null; description: string | null; photos: MyPhoto[] };

const BUCKET = "tcl-gallery";
const PARALLEL = 3;
const DENIED = "Not allowed by the database. Ask an administrator to run supabase/gallery-manage.sql in Supabase.";

function EventEditor({ ev, categories, onSave, onCancel }: {
  ev: MyEvent;
  categories: string[];
  onSave: (next: { title: string; category: string; event_date: string; description: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const today = todayLocal();
  const [title, setTitle] = useState(ev.title);
  const [category, setCategory] = useState(ev.category ?? EVENT_CATEGORIES[0]);
  const [date, setDate] = useState(ev.event_date ?? today);
  const [description, setDescription] = useState(ev.description ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const len = description.trim().length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = validateEventInput({ title, description, date, today });
    if (problem) return setError(problem);
    setSaving(true); setError("");
    await onSave({ title: title.trim(), category, event_date: date, description: description.trim() });
    setSaving(false);
  }

  return <form onSubmit={submit} className="grid gap-3">
    <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX} required aria-label="Event title" />
    <div className="grid gap-3 sm:grid-cols-2">
      <input className="input" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required aria-label="Date of the event" />
      <CategorySelect value={category} onChange={setCategory} custom={categories} />
    </div>
    <textarea className="input !min-h-[100px]" value={description} onChange={(e) => setDescription(e.target.value)} aria-label="Description" />
    <p className={`text-right text-xs font-semibold ${len >= DESC_MIN && len <= DESC_MAX ? "text-emerald-600" : "text-amber-600"}`}>{len}/{DESC_MAX} (min {DESC_MIN})</p>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="flex gap-2">
      <button disabled={saving} className="btn btn-dark btn-sm">{saving ? "Saving…" : "Save changes"}</button>
      <button type="button" onClick={onCancel} className="btn btn-outline btn-sm">Cancel</button>
    </div>
  </form>;
}

export function MyEvents({ events: initial, categories, homePhotoId }: { events: MyEvent[]; categories: string[]; homePhotoId: string | null }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [events, setEvents] = useState(initial);
  const [homeId, setHomeId] = useState<string | null>(homePhotoId);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ id: string; text: string; ok: boolean } | null>(null);

  useEffect(() => setHomeId(homePhotoId), [homePhotoId]);
  useEffect(() => setEvents(initial), [initial]); // refreshed by the server after a new event is published

  const say = (id: string, text: string, ok = false) => setNote({ id, text, ok });
  const patch = (id: string, fn: (e: MyEvent) => MyEvent) => setEvents((es) => es.map((e) => (e.id === id ? fn(e) : e)));

  async function saveEvent(ev: MyEvent, next: { title: string; category: string; event_date: string; description: string }) {
    const { data, error } = await supabase.from("gallery_events").update(next).eq("id", ev.id).select("id");
    if (error) {
      const hint = /check constraint/i.test(error.message) && /categor/i.test(error.message)
        ? "The database only accepts the default categories. Run supabase/gallery-manage.sql in Supabase to allow new ones."
        : error.message;
      return say(ev.id, hint);
    }
    if (!data?.length) return say(ev.id, DENIED);
    patch(ev.id, (e) => ({ ...e, ...next }));
    setEditing(null);
    say(ev.id, "Event updated.", true);
    router.refresh();
  }

  async function addPhotos(ev: MyEvent, list: FileList | null) {
    if (!list?.length) return;
    const room = MAX_PHOTOS - ev.photos.length;
    if (room <= 0) return say(ev.id, `Maximum ${MAX_PHOTOS} photos per event.`);
    const problems: string[] = [];
    let valid = Array.from(list).filter((f) => { const bad = validatePhoto(f); if (bad) problems.push(bad); return !bad; });
    if (valid.length > room) { problems.push(`Only ${room} more photo(s) can be added (maximum ${MAX_PHOTOS}).`); valid = valid.slice(0, room); }
    if (!valid.length) return say(ev.id, problems.join(" "));

    setBusy(ev.id); setNote(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setBusy(null); return say(ev.id, "Please sign in again."); }

    const added: MyPhoto[] = [];
    async function uploadOne(file: File) {
      const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
      if (upErr) { problems.push(`${file.name}: ${upErr.message}`); return; }
      const { data: row, error: rowErr } = await supabase.from("gallery_photos")
        .insert({ event_id: ev.id, storage_path: path, caption: null, uploaded_by: user!.id, status: "approved" }).select("id").single();
      if (rowErr || !row) { await supabase.storage.from(BUCKET).remove([path]); problems.push(`${file.name}: ${rowErr?.message ?? "could not be saved"}`); return; }
      const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
      added.push({ id: row.id, storage_path: path, url: signed?.signedUrl ?? undefined, canDelete: true });
    }
    for (let i = 0; i < valid.length; i += PARALLEL) await Promise.all(valid.slice(i, i + PARALLEL).map(uploadOne));

    setBusy(null);
    if (added.length) patch(ev.id, (e) => ({ ...e, photos: [...e.photos, ...added] }));
    say(ev.id, [added.length ? `${added.length} photo(s) added.` : "", ...problems].filter(Boolean).join(" "), added.length > 0 && problems.length === 0);
  }

  async function toggleHome(ev: MyEvent, p: MyPhoto) {
    const next = homeId === p.id ? null : p.id; // clicking the current home photo removes it
    setBusy(ev.id); setNote(null);
    const res = await setHomePhoto(next);
    setBusy(null);
    if (!res.ok) return say(ev.id, res.error ?? "The home page could not be updated.");
    setHomeId(next);
    say(ev.id, next ? "This photo is now shown on the home page." : "The photo was removed from the home page.", true);
  }

  async function removePhoto(ev: MyEvent, p: MyPhoto) {
    if (ev.photos.length <= 1) return say(ev.id, "An event needs at least one photo. Add another photo first, or delete the whole event.");
    if (!window.confirm("Delete this photo permanently?")) return;
    setBusy(ev.id); setNote(null);
    const { data, error } = await supabase.from("gallery_photos").delete().eq("id", p.id).select("id");
    if (error) { setBusy(null); return say(ev.id, error.message); }
    if (!data?.length) { setBusy(null); return say(ev.id, DENIED); }
    await supabase.storage.from(BUCKET).remove([p.storage_path]);
    setBusy(null);
    patch(ev.id, (e) => ({ ...e, photos: e.photos.filter((x) => x.id !== p.id) }));
    say(ev.id, "Photo deleted.", true);
  }

  async function removeEvent(ev: MyEvent) {
    if (!window.confirm(`Delete “${ev.title}” and its ${ev.photos.length} photo(s) permanently? This cannot be undone.`)) return;
    setBusy(ev.id); setNote(null);
    if (ev.photos.length) {
      const ids = ev.photos.map((p) => p.id);
      const { data, error } = await supabase.from("gallery_photos").delete().in("id", ids).select("id");
      if (error) { setBusy(null); return say(ev.id, error.message); }
      if ((data?.length ?? 0) !== ids.length) { setBusy(null); say(ev.id, DENIED); router.refresh(); return; }
      await supabase.storage.from(BUCKET).remove(ev.photos.map((p) => p.storage_path));
    }
    const { data, error } = await supabase.from("gallery_events").delete().eq("id", ev.id).select("id");
    setBusy(null);
    if (error) return say(ev.id, error.message);
    if (!data?.length) { say(ev.id, DENIED); router.refresh(); return; }
    setEvents((es) => es.filter((e) => e.id !== ev.id));
  }

  return <section className="card p-5 sm:p-7 md:p-10">
    <p className="eyebrow">My events</p>
    <h2 className="mt-3 text-3xl font-bold">Events I shared.</h2>
    <p className="mt-3 leading-7 text-slate-600">Edit the details of an event, add photos, delete photos, or delete the whole event. Changes are visible in the public gallery straight away.</p>
    <p className="mt-2 flex items-start gap-2 text-sm leading-6 text-slate-500"><Home size={16} className="mt-1 shrink-0 text-brand" /><span>Click the <strong className="font-semibold text-slate-700">house icon</strong> on a photo to display it on the home page, in the large blue banner. Only one photo is shown there at a time: choosing another one replaces it, and clicking the same icon again removes it.</span></p>
    <p className="mt-2 rounded-xl bg-sky p-3 text-sm leading-6 text-slate-600"><strong className="font-semibold text-slate-700">Best size for the home banner:</strong> a wide (landscape, 16:9) photo of <strong className="font-semibold text-slate-700">1920 × 1080 px</strong>, up to {MAX_PHOTO_MB} MB (JPG, PNG or WebP). Smaller photos are fine as long as they keep the same 16:9 proportion (for example 1280 × 720 or 960 × 540): the banner always follows this ratio, on every screen size. A photo with a different ratio will be cropped, and a much smaller one may look blurry on large screens. Keep the people in the centre or on the right of the photo, as the text sits on the left.</p>

    <div className="mt-6 grid gap-5">
      {events.length === 0 && <p className="rounded-xl bg-mist p-6 text-center text-sm text-slate-500">You have not shared any event yet. Use the form above to publish your first one.</p>}

      {events.map((ev) => {
        const mine = note?.id === ev.id ? note : null;
        const working = busy === ev.id;
        return <article key={ev.id} className="rounded-2xl border border-line p-4">
          {editing === ev.id
            ? <EventEditor ev={ev} categories={categories} onSave={(next) => saveEvent(ev, next)} onCancel={() => setEditing(null)} />
            : <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words font-bold">{ev.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{ev.category}{ev.event_date ? ` · ${fmtDay(ev.event_date, { day: "numeric", month: "short", year: "numeric" })}` : ""}</p>
                {ev.description && <p className="mt-2 break-words text-sm leading-6 text-slate-600">{ev.description}</p>}
              </div>
              <div className="flex gap-1">
                <button type="button" disabled={working} onClick={() => { setEditing(ev.id); setNote(null); }} title="Edit details" className="flex h-10 w-10 items-center justify-center sm:h-8 sm:w-8 rounded-full bg-mist text-slate-600 hover:text-ink"><Pencil size={14} /><span className="sr-only">Edit {ev.title}</span></button>
                <button type="button" disabled={working} onClick={() => removeEvent(ev)} title="Delete event" className="flex h-10 w-10 items-center justify-center sm:h-8 sm:w-8 rounded-full bg-red-50 text-red-700"><Trash2 size={14} /><span className="sr-only">Delete {ev.title}</span></button>
              </div>
            </div>}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500">{ev.photos.length}/{MAX_PHOTOS} photo(s)</span>
            <label className={`btn btn-outline btn-sm cursor-pointer ${working || ev.photos.length >= MAX_PHOTOS ? "pointer-events-none opacity-50" : ""}`}>
              <ImagePlus size={14} /> {working ? "Working…" : "Add photos"}
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={working || ev.photos.length >= MAX_PHOTOS}
                onChange={(e) => { void addPhotos(ev, e.target.files); e.target.value = ""; }} />
            </label>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">JPG, PNG or WebP · up to {MAX_PHOTO_MB} MB each</p>

          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {ev.photos.map((p) => <li key={p.id} className="group relative aspect-square overflow-hidden rounded-xl bg-sky">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.url && <img src={p.url} alt="" loading="lazy" className="h-full w-full object-cover" />}
              <button type="button" disabled={working} onClick={() => toggleHome(ev, p)} title={homeId === p.id ? "Remove from the home page" : "Show on the home page"} aria-pressed={homeId === p.id}
                className={`absolute left-1 top-1 flex h-9 w-9 items-center justify-center rounded-full shadow sm:h-7 sm:w-7 ${homeId === p.id ? "bg-brand text-white" : "bg-white/95 text-brand sm:opacity-0 sm:transition sm:group-hover:opacity-100 sm:focus:opacity-100"}`}>
                <Home size={14} /><span className="sr-only">{homeId === p.id ? "Remove from the home page" : "Show on the home page"}</span>
              </button>
              {p.canDelete && <button type="button" disabled={working} onClick={() => removePhoto(ev, p)} title="Delete photo"
                className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center sm:h-7 sm:w-7 rounded-full bg-white/95 text-red-700 shadow sm:opacity-0 sm:transition sm:group-hover:opacity-100 sm:focus:opacity-100">
                <Trash2 size={14} /><span className="sr-only">Delete photo</span>
              </button>}
            </li>)}
          </ul>

          {mine && <p role={mine.ok ? "status" : "alert"} className={`mt-3 rounded-xl p-3 text-sm ${mine.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{mine.text}</p>}
        </article>;
      })}
    </div>
  </section>;
}
