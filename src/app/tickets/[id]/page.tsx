import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { PriorityBadge, StatusBadge } from "@/components/ticket-badges";
import { CATEGORIES, PRIORITIES, STATUSES, ticketRef, type Ticket, type TicketComment } from "@/lib/tickets";
import { fmtDateTime } from "@/lib/time";
import { createAdminClient, hasServiceKey } from "@/lib/supabase/admin";
import { isOpenStatus } from "@/lib/tickets";
import { addComment, requesterAction, updateTicket } from "../actions";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, viewer } = await requireViewer(`/tickets/${id}`);

  // A non-UUID id would make Postgres error out; treat it as "not found".
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabase.from("tickets").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const t = data as Ticket;

  const { data: rows } = await supabase.from("ticket_comments").select("*").eq("ticket_id", id).order("created_at");
  const comments = (rows ?? []) as TicketComment[];

  // IT agents and administrators that a ticket can be assigned to.
  let agents: { id: string; name: string }[] = [];
  if (viewer.isIT && hasServiceKey()) {
    const { data: staff } = await createAdminClient().from("profiles").select("id,full_name,role,is_it_agent").or("is_it_agent.eq.true,role.eq.admin");
    agents = (staff ?? []).map((s) => ({ id: s.id as string, name: (s.full_name as string) || "(no name)" })).sort((a, b) => a.name.localeCompare(b.name));
  }
  const isRequester = t.requester_id === viewer.id;

  return <main className="min-h-screen bg-mist py-12">
    <div className="container">
      <Link href="/tickets" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft size={14} />All tickets</Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-400">{ticketRef(t.number)}</p>
          <h1 className="mt-1 break-words text-3xl font-bold md:text-4xl">{t.title}</h1>
        </div>
        <div className="flex gap-2"><PriorityBadge priority={t.priority} /><StatusBadge status={t.status} /></div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <section className="grid gap-4">
          <article className="card p-6">
            <p className="text-sm text-slate-500"><strong className="text-ink">{t.requester_name}</strong> · {t.department} · {fmtDateTime(t.created_at)}</p>
            <p className="mt-4 whitespace-pre-wrap break-words leading-7">{t.description}</p>
          </article>

          {comments.map((c) => <article key={c.id} className={`card p-5 ${c.is_internal ? "!border-amber-200 !bg-amber-50" : c.is_staff ? "!border-blue-200 !bg-sky" : ""}`}>
            <p className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <strong className="text-ink">{c.author_name}</strong>
              {c.is_staff && <span className="badge bg-brand text-white">IT</span>}
              {c.is_internal && <span className="badge bg-amber-100 text-amber-800"><Lock size={11} className="mr-1" />Internal note</span>}
              <span>{fmtDateTime(c.created_at)}</span>
            </p>
            <p className="mt-3 whitespace-pre-wrap break-words leading-7">{c.body}</p>
          </article>)}

          {isRequester && t.status !== "closed" && <form action={requesterAction} className="card flex flex-wrap items-center justify-between gap-3 p-5">
            <input type="hidden" name="ticket_id" value={t.id} />
            {isOpenStatus(t.status)
              ? <><p className="text-sm text-slate-600">Problem solved? Let the IT team know.</p><button name="act" value="resolve" className="btn btn-outline btn-sm">Mark as resolved</button></>
              : <><p className="text-sm text-slate-600">This ticket is resolved. Is the problem back?</p><button name="act" value="reopen" className="btn btn-outline btn-sm">Reopen ticket</button></>}
          </form>}

          {t.status === "closed" ? <p className="card p-5 text-sm text-slate-500">This ticket is closed. Please open a new ticket if the problem comes back.</p> :
          <form action={addComment} className="card grid gap-3 p-5">
            <input type="hidden" name="ticket_id" value={t.id} />
            <label className="label">Reply
              <textarea className="input" name="body" required maxLength={5000} placeholder={viewer.isIT ? "Write to the requester…" : "Add information or reply to the IT team…"} />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {viewer.isIT ? <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="internal" /> Internal note (hidden from the requester)</label> : <span />}
              <button className="btn btn-primary btn-sm">Send reply</button>
            </div>
          </form>}
        </section>

        <aside className="grid gap-4 lg:sticky lg:top-24">
          <dl className="card grid gap-3 p-5 text-sm">
            {([
              ["Requester", `${t.requester_name}${t.requester_email ? ` (${t.requester_email})` : ""}`],
              ["Department", t.department],
              ["Category", CATEGORIES[t.category]],
              ["Assigned to", t.assigned_name ?? "Unassigned"],
              ["Created", fmtDateTime(t.created_at)],
              ["Last update", fmtDateTime(t.updated_at)],
              ...(t.resolved_at ? [["Resolved", fmtDateTime(t.resolved_at)]] : []),
            ] as [string, string][]).map(([k, v]) => <div key={k}><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{k}</dt><dd className="mt-0.5 break-words">{v}</dd></div>)}
          </dl>

          {viewer.isIT && <form action={updateTicket} className="card grid gap-3 p-5">
            <h2 className="font-bold">Manage ticket</h2>
            <input type="hidden" name="ticket_id" value={t.id} />
            <label className="label">Status
              <select className="input" name="status" defaultValue={t.status}>{Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label className="label">Priority
              <select className="input" name="priority" defaultValue={t.priority}>{Object.entries(PRIORITIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label className="label">Assignment
              <select className="input" name="assignee" defaultValue="keep">
                <option value="keep">{t.assigned_name ? `Keep ${t.assigned_name}` : "Keep unassigned"}</option>
                {t.assigned_to && <option value="none">Unassign</option>}
                {t.assigned_to !== viewer.id && <option value="me">Assign to me</option>}
                {agents.filter((a) => a.id !== viewer.id && a.id !== t.assigned_to).map((a) => <option key={a.id} value={a.id}>Assign to {a.name}</option>)}
              </select>
            </label>
            <button className="btn btn-dark btn-sm">Save changes</button>
          </form>}
        </aside>
      </div>
    </div>
  </main>;
}
