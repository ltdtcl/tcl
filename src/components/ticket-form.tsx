"use client";
import { useActionState } from "react";
import { Send } from "lucide-react";
import { createTicket, type TicketState } from "@/app/tickets/actions";
import { DEPARTMENTS } from "@/lib/departments";
import { CATEGORIES, PRIORITIES } from "@/lib/tickets";

export function TicketForm({ defaultDepartment }: { defaultDepartment: string | null }) {
  const [state, action, pending] = useActionState<TicketState, FormData>(createTicket, {});
  return (
    <form action={action} className="card grid gap-5 p-6 md:p-8">
      <label className="label">Subject
        <input className="input" name="title" required minLength={5} maxLength={140} placeholder="e.g. Headset not detected on workstation 14" />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label">Your department
          <select className="input" name="department" required defaultValue={defaultDepartment ?? ""}>
            <option value="" disabled>Choose…</option>
            {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label className="label">Category
          <select className="input" name="category" defaultValue="other">
            {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>

      <label className="label">Priority
        <select className="input" name="priority" defaultValue="normal">
          {Object.entries(PRIORITIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <span className="text-xs font-normal text-slate-500">Urgent = a team cannot work. High = serious impact with a workaround.</span>
      </label>

      <label className="label">Description
        <textarea className="input" name="description" required minLength={10} maxLength={5000} placeholder="What happened? What did you expect? Since when? Include the machine name or error message if you have one." />
      </label>

      {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="btn btn-primary w-full sm:w-auto sm:justify-self-start"><Send size={16} />{pending ? "Sending…" : "Submit ticket"}</button>
    </form>
  );
}
