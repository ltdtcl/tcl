import Link from "next/link";
import { BarChart3, Plus } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { PriorityBadge, StatusBadge } from "@/components/ticket-badges";
import { CATEGORIES, PRIORITIES, isKey, isOpenStatus, ticketRef, type Ticket } from "@/lib/tickets";
import { fmtDateTime } from "@/lib/time";

export const metadata = { title: "IT tickets | TCL" };

type Sp = { scope?: string; view?: string; q?: string; cat?: string; prio?: string; who?: string };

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

  const term = (sp.q ?? "").trim().slice(0, 80);
  const cat = isKey(CATEGORIES, sp.cat) ? sp.cat : "";
  const prio = isKey(PRIORITIES, sp.prio) ? sp.prio : "";
  const who = viewer.isIT && (sp.who === "me" || sp.who === "none") ? sp.who : "";
  const filtering = Boolean(term || cat || prio || who);
  const needle = term.toLowerCase();

  const shown = all.filter((t) =>
    (view === "everything" || (view === "active" ? isOpenStatus(t.status) : !isOpenStatus(t.status))) &&
    (!cat || t.category === cat) &&
    (!prio || t.priority === prio) &&
    (who === "me" ? t.assigned_to === viewer.id : who === "none" ? !t.assigned_to : true) &&
    (!needle || `${ticketRef(t.number)} ${t.title} ${t.requester_name} ${t.description}`.toLowerCase().includes(needle)));
  const counts = {
    open: all.filter((t) => t.status === "open").length,
    progress: all.filter((t) => t.status === "in_progress").length,
    urgent: all.filter((t) => t.priority === "urgent" && isOpenStatus(t.status)).length,
    unassigned: all.filter((t) => !t.assigned_to && isOpenStatus(t.status)).length,
  };

  const href = (o: Record<string, string>) => {
    const cur: Record<string, string> = { scope, view, q: term, cat, prio, who, ...o };
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(cur)) if (v) p.set(k, v);
    return `/tickets?${p}`;
  };
  const tab = (active: boolean) => `btn btn-sm ${active ? "btn-primary" : "btn-outline"}`;

  return <main className="min-h-screen bg-mist py-12">
    <div className="container">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">TCL team portal</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl md:text-5xl">IT support tickets</h1>
          <p className="mt-3 max-w-2xl text-slate-600">{scope === "all" ? "All tickets sent to the IT department." : "Your requests to the IT department."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {viewer.isIT && <Link href="/tickets/stats" className="btn btn-outline"><BarChart3 size={16} />Statistics</Link>}
          <Link href="/tickets/new" className="btn btn-primary"><Plus size={16} />New ticket</Link>
        </div>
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

      <form method="get" action="/tickets" className="card mt-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_auto] lg:items-end">
        <input type="hidden" name="scope" value={scope} />
        <input type="hidden" name="view" value={view} />
        <label className="label sm:col-span-2 lg:col-span-1">Search
          <input className="input" type="search" name="q" defaultValue={term} placeholder="Subject, person, IT-0012…" />
        </label>
        <label className="label">Category
          <select className="input" name="cat" defaultValue={cat}>
            <option value="">All</option>
            {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="label">Priority
          <select className="input" name="prio" defaultValue={prio}>
            <option value="">All</option>
            {Object.entries(PRIORITIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        {viewer.isIT
          ? <label className="label">Assigned to
              <select className="input" name="who" defaultValue={who}>
                <option value="">Anyone</option>
                <option value="me">Me</option>
                <option value="none">Unassigned</option>
              </select>
            </label>
          : <span className="hidden lg:block" />}
        <div className="flex gap-2">
          <button className="btn btn-dark btn-sm">Apply</button>
          {filtering && <Link href={href({ q: "", cat: "", prio: "", who: "" })} className="btn btn-outline btn-sm">Clear</Link>}
        </div>
      </form>
      <p className="mt-3 text-sm text-slate-500">{shown.length} ticket{shown.length === 1 ? "" : "s"}{filtering ? " match your filters" : ""}</p>

      <div className="mt-3 grid gap-3">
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
