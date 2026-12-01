import Link from "next/link";
import { Plus } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { PriorityBadge, StatusBadge } from "@/components/ticket-badges";
import { CATEGORIES, isOpenStatus, ticketRef, type Ticket } from "@/lib/tickets";
import { fmtDateTime } from "@/lib/time";

export const metadata = { title: "IT tickets | TCL" };

type Sp = { scope?: string; view?: string };

export default async function TicketsPage({ searchParams }: { searchParams: Promise<Sp> }) {
  const sp = await searchParams;
  const { supabase, viewer } = await requireViewer("/tickets");

  // IT staff see everything by default; everyone can switch to "my tickets".
  const scope = viewer.isIT && sp.scope !== "mine" ? "all" : "mine";
  const view = sp.view === "done" || sp.view === "everything" ? sp.view : "active";

  let q = supabase.from("tickets").select("*").order("updated_at", { ascending: false }).limit(500);
  if (scope === "mine") q = q.eq("requester_id", viewer.id);
  const { data } = await q;
  const all = (data ?? []) as Ticket[];

  const shown = all.filter((t) => view === "everything" || (view === "active" ? isOpenStatus(t.status) : !isOpenStatus(t.status)));
  const counts = {
    open: all.filter((t) => t.status === "open").length,
    progress: all.filter((t) => t.status === "in_progress").length,
    urgent: all.filter((t) => t.priority === "urgent" && isOpenStatus(t.status)).length,
    unassigned: all.filter((t) => !t.assigned_to && isOpenStatus(t.status)).length,
  };

  const href = (o: Partial<Sp>) => {
    const p = new URLSearchParams({ scope, view, ...o } as Record<string, string>);
    return `/tickets?${p}`;
  };
  const tab = (active: boolean) => `btn btn-sm ${active ? "btn-primary" : "btn-outline"}`;

  return <main className="min-h-screen bg-[#F5F8FC] py-12">
    <div className="container">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">TCL team portal</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl md:text-5xl">IT support tickets</h1>
          <p className="mt-3 max-w-2xl text-slate-600">{scope === "all" ? "All tickets sent to the IT department." : "Your requests to the IT department."}</p>
        </div>
        <Link href="/tickets/new" className="btn btn-primary"><Plus size={16} />New ticket</Link>
      </div>

      {scope === "all" && <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {([["Open", counts.open], ["In progress", counts.progress], ["Unassigned", counts.unassigned], ["Urgent", counts.urgent]] as const).map(([l, n]) =>
          <div key={l} className="card p-5"><p className="text-3xl font-bold">{n}</p><p className="mt-1 text-sm text-slate-500">{l}</p></div>)}
      </div>}

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <Link href={href({ view: "active" })} className={tab(view === "active")}>Active</Link>
        <Link href={href({ view: "done" })} className={tab(view === "done")}>Resolved</Link>
        <Link href={href({ view: "everything" })} className={tab(view === "everything")}>All</Link>
        {viewer.isIT && <span className="ml-auto flex gap-2">
          <Link href={href({ scope: "all" })} className={tab(scope === "all")}>Everyone</Link>
          <Link href={href({ scope: "mine" })} className={tab(scope === "mine")}>My tickets</Link>
        </span>}
      </div>

      <div className="mt-4 grid gap-3">
        {shown.length === 0 && <p className="card p-8 text-slate-500">No tickets here.</p>}
        {shown.map((t) => <Link key={t.id} href={`/tickets/${t.id}`} className="card block p-4 transition hover:border-brand md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-400">{ticketRef(t.number)} · {CATEGORIES[t.category]}</p>
              <p className="mt-1 break-words text-base font-bold">{t.title}</p>
              <p className="mt-1 text-xs text-slate-500">
                {scope === "all" && <>{t.requester_name} · </>}{t.department} · updated {fmtDateTime(t.updated_at)}
                {t.assigned_name && <> · assigned to {t.assigned_name}</>}
              </p>
            </div>
            <div className="flex flex-wrap gap-2"><PriorityBadge priority={t.priority} /><StatusBadge status={t.status} /></div>
          </div>
        </Link>)}
      </div>
    </div>
  </main>;
}
