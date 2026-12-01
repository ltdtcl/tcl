"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Briefcase, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { Modal } from "@/components/modal";
import { CareerForm } from "@/components/career-form";
import { deleteCareer, type CareerState } from "@/app/hr/careers/actions";
import type { Career } from "@/lib/career-rules";

function DeleteCareer({ career, onDone }: { career: Career; onDone: (message: string) => void }) {
  const [state, action, pending] = useActionState<CareerState, FormData>(deleteCareer, {});
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => { if (state.ok) done.current(state.message ?? "Position deleted."); }, [state]);
  return <form action={action}>
    <input type="hidden" name="id" value={career.id} />
    <ConfirmButton message={`Delete “${career.title}”? This cannot be undone.`} className="btn btn-outline btn-sm !border-red-200 !text-red-700">
      <Trash2 size={14} />{pending ? "Deleting…" : "Delete"}
    </ConfirmButton>
    {state.error && <p role="alert" className="mt-2 max-w-xs rounded-xl bg-red-50 p-2 text-xs text-red-700">{state.error}</p>}
  </form>;
}

export function CareerManager({ careers }: { careers: Career[] }) {
  const [form, setForm] = useState<"new" | Career | null>(null);
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function done(message: string) {
    setForm(null);
    setToast(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 5000);
  }

  const openCount = careers.filter((c) => c.is_open).length;

  return <section aria-label="Job openings" className="mt-8">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-slate-500">{openCount} open · {careers.length - openCount} closed</p>
      <button type="button" onClick={() => setForm("new")} className="btn btn-primary btn-sm"><Plus size={16} />Add a position</button>
    </div>

    {toast && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{toast}</p>}

    {careers.length === 0
      ? <p className="card p-8 text-slate-600">No position yet. Add the first one and it will appear on the Careers page.</p>
      : <ul className="grid gap-3">
        {careers.map((c) => <li key={c.id} className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky text-brand"><Briefcase size={20} /></span>
              <div className="min-w-0">
                <h2 className="break-words text-lg font-bold">{c.title} <span className={`badge ml-1 align-middle ${c.is_open ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{c.is_open ? "Open" : "Closed"}</span></h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                  {c.department && <span>{c.department}</span>}
                  {c.employment_type && <span>{c.employment_type}</span>}
                  {c.location && <span className="inline-flex items-center gap-1.5"><MapPin size={14} />{c.location}</span>}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-start gap-2">
              <button type="button" onClick={() => setForm(c)} className="btn btn-outline btn-sm"><Pencil size={14} />Edit</button>
              <DeleteCareer career={c} onDone={done} />
            </div>
          </div>
          <p className="mt-3 line-clamp-3 whitespace-pre-line break-words text-sm leading-6 text-slate-600">{c.description}</p>
        </li>)}
      </ul>}

    {form && <Modal label={form === "new" ? "Add a position" : "Edit position"} onClose={() => setForm(null)}>
      <CareerForm key={form === "new" ? "new" : form.id} career={form === "new" ? undefined : form} onSuccess={done} />
    </Modal>}
  </section>;
}
