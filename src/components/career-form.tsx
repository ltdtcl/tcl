"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Plus, Save } from "lucide-react";
import { createCareer, updateCareer, type CareerState } from "@/app/hr/careers/actions";
import { CAREER_DESC_MAX, CAREER_DESC_MIN, CAREER_TITLE_MAX, EMPLOYMENT_TYPES, type Career } from "@/lib/career-rules";
import { DEPARTMENTS } from "@/lib/departments";

/** Add a job opening, or edit one when `career` is given. */
export function CareerForm({ career, onSuccess }: { career?: Career; onSuccess: (message: string) => void }) {
  const [state, action, pending] = useActionState<CareerState, FormData>(career ? updateCareer : createCareer, {});
  const [len, setLen] = useState(career?.description.length ?? 0);
  const done = useRef(onSuccess);
  done.current = onSuccess;
  useEffect(() => { if (state.ok) done.current(state.message ?? "Saved."); }, [state]);

  return <form action={action} className="grid gap-4">
    <div>
      <h2 className="pr-10 text-2xl font-bold">{career ? "Edit position" : "Add a position"}</h2>
      <p className="mt-1 text-sm text-slate-500">Open positions appear on the public Careers page straight away.</p>
    </div>
    {career && <input type="hidden" name="id" value={career.id} />}
    <label className="label">Job title
      <input className="input" name="title" required minLength={2} maxLength={CAREER_TITLE_MAX} defaultValue={career?.title} placeholder="e.g. Customer Support Agent" autoFocus />
    </label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="label">Department <span className="font-normal text-slate-400">(optional)</span>
        <select className="input" name="department" defaultValue={career?.department ?? ""}>
          <option value="">—</option>
          {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </label>
      <label className="label">Contract <span className="font-normal text-slate-400">(optional)</span>
        <select className="input" name="employment_type" defaultValue={career?.employment_type ?? ""}>
          <option value="">—</option>
          {EMPLOYMENT_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </label>
    </div>
    <label className="label">Location <span className="font-normal text-slate-400">(optional)</span>
      <input className="input" name="location" maxLength={120} defaultValue={career?.location ?? ""} placeholder="e.g. Ebene, Mauritius" />
    </label>
    <label className="label">Description
      <textarea className="input !min-h-[160px]" name="description" required minLength={CAREER_DESC_MIN} maxLength={CAREER_DESC_MAX} defaultValue={career?.description} onChange={(e) => setLen(e.target.value.length)} placeholder="Role, responsibilities, profile we are looking for…" />
    </label>
    <p className="-mt-2 text-right text-xs font-semibold text-slate-400">{len}/{CAREER_DESC_MAX}</p>
    <label className="flex items-start gap-3 rounded-xl bg-mist p-3 text-sm font-semibold">
      <input type="checkbox" name="is_open" defaultChecked={career?.is_open ?? true} className="mt-0.5 h-4 w-4" />
      <span>Open: show this position on the Careers page<span className="block text-xs font-normal text-slate-500">Untick to close it without deleting it.</span></span>
    </label>
    {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
    <button disabled={pending} className="btn btn-primary w-full">
      {career ? <Save size={16} /> : <Plus size={16} />}
      {career ? (pending ? "Saving…" : "Save changes") : (pending ? "Publishing…" : "Add position")}
    </button>
  </form>;
}
