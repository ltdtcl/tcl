"use client";
import { useState } from "react";
import { CATEGORY_MAX, validateCategory } from "@/lib/gallery-rules";

const ADD = "__add_category__";
const clean = (s: string) => s.trim().replace(/\s+/g, " ");

/** Merges lists of categories, ignoring case and keeping the first spelling met. */
export function mergeCategories(...lists: readonly (readonly string[])[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) for (const raw of list) {
    const c = clean(raw ?? "");
    if (!c || seen.has(c.toLowerCase())) continue;
    seen.add(c.toLowerCase());
    out.push(c);
  }
  return out;
}

/** Category drop-down with an "Add category…" entry at the bottom. */
export function CategorySelect({ value, onChange, options, className = "input" }: {
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  className?: string;
}) {
  const [custom, setCustom] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const all = mergeCategories(options, custom, value ? [value] : []);

  function confirmAdd() {
    const name = clean(draft);
    const bad = validateCategory(name);
    if (bad) return setError(bad);
    const existing = all.find((c) => c.toLowerCase() === name.toLowerCase());
    const final = existing ?? name;
    if (!existing) setCustom((c) => [...c, final]);
    onChange(final);
    setAdding(false); setDraft(""); setError("");
  }

  function cancelAdd() { setAdding(false); setDraft(""); setError(""); }

  return <div className="grid gap-2">
    <select
      className={className}
      value={adding ? ADD : value}
      onChange={(e) => {
        if (e.target.value === ADD) { setAdding(true); return; }
        setAdding(false); setError("");
        onChange(e.target.value);
      }}
    >
      {all.map((c) => <option key={c} value={c}>{c}</option>)}
      <option value={ADD}>＋ Add category…</option>
    </select>

    {adding && <div className="grid gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
      <input
        autoFocus
        className="input"
        value={draft}
        maxLength={CATEGORY_MAX}
        placeholder="New category name"
        onChange={(e) => { setDraft(e.target.value); setError(""); }}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); confirmAdd(); } if (e.key === "Escape") cancelAdd(); }}
      />
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={confirmAdd} className="btn btn-dark btn-sm">Add category</button>
        <button type="button" onClick={cancelAdd} className="btn btn-outline btn-sm">Cancel</button>
      </div>
    </div>}
  </div>;
}
