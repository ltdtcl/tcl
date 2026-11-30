"use client";
import { useEffect, useMemo, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DESC_MAX, DESC_MIN, EVENT_CATEGORIES, MAX_PHOTOS, MAX_PHOTO_MB, TITLE_MAX, validateEventInput, validatePhoto } from "@/lib/gallery-rules";
import { todayLocal } from "@/lib/time";

const fileKey = (f: File) => `${f.name}-${f.size}-${f.lastModified}`;
const PARALLEL = 3;

export function TeamUpload() {
  const today = todayLocal();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(EVENT_CATEGORIES[0]);
  const [date, setDate] = useState(today);
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const previews = useMemo(() => files.map((f) => ({ key: fileKey(f), name: f.name, url: URL.createObjectURL(f) })), [files]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);

  const len = description.trim().length;
  const lenTone = len === 0 ? "text-slate-400" : len < DESC_MIN || len > DESC_MAX ? "text-amber-600" : "text-emerald-600";

  function addFiles(list: FileList | null) {
    if (!list) return;
    const problems: string[] = [];
    const next = [...files];
    for (const f of Array.from(list)) {
      const bad = validatePhoto(f);
      if (bad) { problems.push(bad); continue; }
      if (next.some((x) => fileKey(x) === fileKey(f))) continue;
      if (next.length >= MAX_PHOTOS) { problems.push(`Maximum ${MAX_PHOTOS} photos per event.`); break; }
      next.push(f);
    }
    setFiles(next);
    setError(problems.join(" "));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const problem = validateEventInput({ title, description, date, today });
    if (problem) return setError(problem);
    if (!files.length) return setError("Please add at least one photo.");

    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setBusy(false); return setError("Please sign in again."); }

    const { data: event, error: eventError } = await supabase
      .from("gallery_events")
      .insert({ title: title.trim(), category, event_date: date, description: description.trim() })
      .select("id")
      .single();
    if (eventError || !event) { setBusy(false); return setError(eventError?.message ?? "Could not create the event."); }

    let uploaded = 0;
    const failed: string[] = [];
    async function uploadOne(file: File) {
      const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const { error: upErr } = await supabase.storage.from("tcl-gallery").upload(path, file, { contentType: file.type });
      if (upErr) { failed.push(`${file.name}: ${upErr.message}`); return; }
      const { error: rowErr } = await supabase.from("gallery_photos").insert({ event_id: event!.id, storage_path: path, caption: null, uploaded_by: user!.id, status: "pending" });
      if (rowErr) { await supabase.storage.from("tcl-gallery").remove([path]); failed.push(`${file.name}: ${rowErr.message}`); return; }
      uploaded++;
      setProgress(`Uploading photos… ${uploaded}/${files.length}`);
    }
    setProgress(`Uploading photos… 0/${files.length}`);
    for (let i = 0; i < files.length; i += PARALLEL) await Promise.all(files.slice(i, i + PARALLEL).map(uploadOne));

    setBusy(false);
    setProgress("");
    if (uploaded === 0) {
      await supabase.from("gallery_events").delete().eq("id", event.id); // do not leave an empty event behind
      return setError(`No photo could be uploaded. ${failed[0] ?? ""}`);
    }
    if (failed.length) setError(`${failed.length} photo(s) failed: ${failed.join(" · ")}`);
    setDone(`“${title.trim()}” was submitted with ${uploaded} photo${uploaded > 1 ? "s" : ""}. It will appear in the gallery once an administrator approves it.`);
    setTitle(""); setDescription(""); setFiles([]); setDate(today);
  }

  if (done) {
    return <main className="min-h-[75vh] bg-[#F4F8FE] py-16"><div className="container max-w-2xl"><div className="card p-7 md:p-10">
      <p className="eyebrow">TCL team portal</p>
      <h1 className="mt-3 text-4xl font-bold">Thank you!</h1>
      <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-4 leading-7 text-emerald-800">{done}</p>
      {error && <p role="alert" className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">{error}</p>}
      <button type="button" onClick={() => { setDone(""); setError(""); }} className="btn btn-primary mt-6">Share another event</button>
    </div></div></main>;
  }

  return <main className="min-h-[75vh] bg-[#F4F8FE] py-16"><div className="container max-w-2xl"><div className="card p-7 md:p-10">
    <p className="eyebrow">TCL team portal</p>
    <h1 className="mt-3 text-4xl font-bold">Share an event.</h1>
    <p className="mt-4 leading-7 text-slate-600">Add the photos of a company celebration, event or team-building activity. An administrator reviews everything before it is published.</p>

    <form onSubmit={submit} className="mt-8 grid gap-5">
      <label className="label">Event title
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX} required placeholder="e.g. Year-end celebration 2026" />
      </label>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="label">Date of the event
          <input className="input" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="label">Category
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>{EVENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
      </div>

      <label className="label">Short description
        <textarea className="input !min-h-[110px]" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What was the occasion? Who took part? A couple of sentences is perfect." />
        <span className="flex justify-between text-xs font-normal">
          <span className="text-slate-500">Between {DESC_MIN} and {DESC_MAX} characters, about two short sentences.</span>
          <span className={`font-semibold ${lenTone}`}>{len}/{DESC_MAX}</span>
        </span>
      </label>

      <div className="grid gap-2">
        <span className="text-[13px] font-semibold">Photos <span className="font-normal text-slate-400">({files.length}/{MAX_PHOTOS})</span></span>
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-blue-300 bg-blue-50 p-6 text-center text-sm text-blue-800">
          <ImagePlus size={24} />
          <span className="font-semibold">Choose photos</span>
          <span className="text-xs text-blue-700/70">JPG, PNG or WebP · up to {MAX_PHOTO_MB} MB each · up to {MAX_PHOTOS} photos</span>
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        </label>
        {previews.length > 0 && <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {previews.map((p, i) => <li key={p.key} className="relative aspect-square overflow-hidden rounded-xl bg-sky">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.name} className="h-full w-full object-cover" />
            <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink/70 text-white hover:bg-ink"><X size={14} /><span className="sr-only">Remove {p.name}</span></button>
          </li>)}
        </ul>}
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="btn btn-primary w-full">{busy ? progress || "Creating event…" : "Submit for approval ↗"}</button>
    </form>
  </div></div></main>;
}
