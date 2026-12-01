"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CATEGORY_MAX, DEFAULT_CATEGORY, EVENT_CATEGORIES, isDefaultCategory, mergeCategories, validateCategory } from "@/lib/gallery-rules";

const ADD = "__add_category__";
const MANAGE = "__manage_categories__";
const clean = (s: string) => s.trim().replace(/\s+/g, " ");
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const rpcError = (m: string) => /could not find the function|schema cache/i.test(m) ? "Run supabase/gallery-manage.sql in Supabase to enable this." : m;

type Mode = "idle" | "add" | "manage";

/**
 * Category drop-down. The last entries open a small panel to add a category
 * and to rename / delete the categories that were added (the 4 built-in ones stay fixed).
 * `custom` = the categories added so far (without the built-in ones).
 */
export function CategorySelect({ value, onChange, custom, className = "input" }: {
  value: string;
  onChange: (value: string) => void;
  custom: readonly string[];
  className?: string;
}) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const customKey = custom.join("\u0000");
  const [list, setList] = useState<string[]>(() => mergeCategories(custom).filter((c) => !isDefaultCategory(c)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setList(mergeCategories(custom).filter((c) => !isDefaultCategory(c))); }, [customKey]);

  const [mode, setMode] = useState<Mode>("idle");
  const [draft, setDraft] = useState("");
  const [renaming, setRenaming] = useState<{ old: string; draft: string } | null>(null);
  const [deleting, setDeleting] = useState<{ name: string; count: number; target: string } | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const all = mergeCategories(EVENT_CATEGORIES, list, value ? [value] : []);

  function close() { setMode("idle"); setDraft(""); setRenaming(null); setDeleting(null); setError(""); setNote(""); }

  async function addCategory() {
    const name = clean(draft);
    const bad = validateCategory(name);
    if (bad) return setError(bad);
    const existing = all.find((c) => same(c, name));
    if (existing) { onChange(existing); return close(); }
    setBusy(true);
    const { error: err } = await supabase.rpc("add_gallery_category", { p_name: name });
    setBusy(false);
    // If the SQL was not run yet the category still works: it is saved with the event itself.
    setList((l) => [...l, name]);
    onChange(name);
    close();
    if (!err) router.refresh();
  }

  async function saveRename() {
    if (!renaming) return;
    const old = renaming.old;
    const name = clean(renaming.draft);
    const bad = validateCategory(name);
    if (bad) return setError(bad);
    if (isDefaultCategory(name)) return setError("That name is already one of the default categories.");
    if (list.some((c) => same(c, name) && !same(c, old))) return setError("A category with this name already exists.");
    if (name === old) { setRenaming(null); return; }
    setBusy(true); setError(""); setNote("");
    const { error: err } = await supabase.rpc("rename_gallery_category", { p_old: old, p_new: name });
    setBusy(false);
    if (err) return setError(rpcError(err.message));
    setList((l) => l.map((c) => (c === old ? name : c)));
    if (same(value, old)) onChange(name);
    setRenaming(null);
    setNote(`“${old}” renamed to “${name}”. Events using it were updated.`);
    router.refresh();
  }

  async function askDelete(name: string) {
    setBusy(true); setError(""); setNote("");
    const pattern = name.replace(/[\\%_]/g, (m) => `\\${m}`);
    const { count, error: err } = await supabase.from("gallery_events").select("id", { count: "exact", head: true }).ilike("category", pattern);
    setBusy(false);
    if (err) return setError(err.message);
    setDeleting({ name, count: count ?? 0, target: DEFAULT_CATEGORY });
  }

  async function confirmDelete() {
    if (!deleting) return;
    const { name, count, target } = deleting;
    setBusy(true); setError("");
    const { error: err } = await supabase.rpc("delete_gallery_category", { p_name: name, p_move_to: count > 0 ? target : DEFAULT_CATEGORY });
    setBusy(false);
    if (err) return setError(rpcError(err.message));
    setList((l) => l.filter((c) => !same(c, name)));
    if (same(value, name)) onChange(count > 0 ? target : DEFAULT_CATEGORY);
    setDeleting(null);
    setNote(count > 0 ? `“${name}” deleted. ${count} event${count > 1 ? "s were" : " was"} moved to “${target}”.` : `“${name}” deleted.`);
    router.refresh();
  }

  const targets = mergeCategories(EVENT_CATEGORIES, list).filter((c) => !deleting || !same(c, deleting.name));
  const stop = (e: React.KeyboardEvent, fn: () => void) => { if (e.key === "Enter") { e.preventDefault(); fn(); } if (e.key === "Escape") close(); };

  return <div className="grid gap-2">
    <select
      className={className}
      value={mode === "add" ? ADD : mode === "manage" ? MANAGE : value}
      onChange={(e) => {
        const v = e.target.value;
        if (v === ADD) { close(); setMode("add"); return; }
        if (v === MANAGE) { close(); setMode("manage"); return; }
        close();
        onChange(v);
      }}
    >
      {all.map((c) => <option key={c} value={c}>{c}</option>)}
      <option value={ADD}>＋ Add category…</option>
      {list.length > 0 && <option value={MANAGE}>✎ Manage categories…</option>}
    </select>

    {mode === "add" && <div className="grid gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
      <input autoFocus className="input" value={draft} maxLength={CATEGORY_MAX} placeholder="New category name"
        onChange={(e) => { setDraft(e.target.value); setError(""); }} onKeyDown={(e) => stop(e, addCategory)} />
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={addCategory} className="btn btn-dark btn-sm">{busy ? "Adding…" : "Add category"}</button>
        <button type="button" onClick={close} className="btn btn-outline btn-sm">Cancel</button>
      </div>
    </div>}

    {mode === "manage" && <div className="grid gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
      <p className="text-xs font-semibold text-blue-900">Categories you added <span className="font-normal text-blue-700/70">· the default ones cannot be changed</span></p>
      {list.length === 0 && <p className="text-xs text-slate-500">No added category left.</p>}
      <ul className="grid gap-2">
        {list.map((c) => <li key={c} className="rounded-lg bg-white p-2 text-sm">
          {renaming?.old === c ? <div className="grid gap-2">
            <input autoFocus className="input" value={renaming.draft} maxLength={CATEGORY_MAX}
              onChange={(e) => { setRenaming({ old: c, draft: e.target.value }); setError(""); }} onKeyDown={(e) => stop(e, saveRename)} />
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={saveRename} className="btn btn-dark btn-sm">{busy ? "Saving…" : "Save"}</button>
              <button type="button" onClick={() => { setRenaming(null); setError(""); }} className="btn btn-outline btn-sm">Cancel</button>
            </div>
          </div> : deleting?.name === c ? <div className="grid gap-2">
            {deleting.count > 0 ? <>
              <p className="text-xs leading-5 text-slate-600"><strong>{deleting.count}</strong> event{deleting.count > 1 ? "s use" : " uses"} “{c}”. Move {deleting.count > 1 ? "them" : "it"} to:</p>
              <select className="input" value={deleting.target} onChange={(e) => setDeleting({ ...deleting, target: e.target.value })}>
                {targets.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </> : <p className="text-xs text-slate-600">No event uses “{c}”. Delete it?</p>}
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={confirmDelete} className="btn btn-dark btn-sm">{busy ? "Deleting…" : deleting.count > 0 ? "Delete and move" : "Delete"}</button>
              <button type="button" onClick={() => { setDeleting(null); setError(""); }} className="btn btn-outline btn-sm">Cancel</button>
            </div>
          </div> : <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 break-words">{c}</span>
            <span className="flex shrink-0 gap-1">
              <button type="button" disabled={busy} onClick={() => { setRenaming({ old: c, draft: c }); setDeleting(null); setError(""); setNote(""); }} title="Rename" className="flex h-9 w-9 items-center justify-center sm:h-7 sm:w-7 rounded-full bg-mist text-slate-600 hover:text-ink"><Pencil size={13} /><span className="sr-only">Rename {c}</span></button>
              <button type="button" disabled={busy} onClick={() => { setRenaming(null); void askDelete(c); }} title="Delete" className="flex h-9 w-9 items-center justify-center sm:h-7 sm:w-7 rounded-full bg-red-50 text-red-700"><Trash2 size={13} /><span className="sr-only">Delete {c}</span></button>
            </span>
          </div>}
        </li>)}
      </ul>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {note && <p role="status" className="text-xs text-emerald-700">{note}</p>}
      <div><button type="button" onClick={close} className="btn btn-outline btn-sm">Close</button></div>
    </div>}
  </div>;
}
