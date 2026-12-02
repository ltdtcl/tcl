import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";
import { CATEGORIES, PRIORITIES, STATUSES, isOpenStatus, ticketRef, type Ticket } from "@/lib/tickets";
import { fmtDateTime } from "@/lib/time";

export const metadata = { title: "Ticket statistics | TCL" };

const PERIODS = { "7": "Last 7 days", "30": "Last 30 days", "90": "Last 90 days", all: "All time" } as const;

function duration(ms: number | null) {
  if (ms === null) return "—";
  const h = ms / 3_600_000;
  if (h < 1) return `${Math.max(1, Math.round(ms / 60_000))} min`;
  if (h < 48) return `${h.toFixed(1)} h`;
  return `${(h / 24).toFixed(1)} days`;
}

function Bars({ rows }: { rows: [string, number][] }) {
  if (!rows.length) return <p className="text-sm text-slate-500">No data yet.</p>;
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return <ul className="grid gap-3">
    {rows.map(([label, n]) => <li key={label} className="text-sm">
      <div className="flex justify-between gap-3"><span className="truncate">{label}</span><span className="font-semibold">{n}</span></div>
      <div className="mt-1 h-2 rounded-full bg-mist"><div className="h-2 rounded-full bg-brand" style={{ width: `${(n / max) * 100}%` }} /></div>
    </li>)}
  </ul>;
}

const count = (list: Ticket[], key: (t: Ticket) => string): [string, number][] => {
  const m = new Map<string, number>();
  for (const t of list) m.set(key(t), (m.get(key(t)) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};

export default async function TicketStatsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const sp = await searchParams;
  const { supabase, viewer } = await requireViewer("/tickets/stats");
  if (!viewer.isIT) return <Restricted what="ticket statistics" />;

  const days = sp.days === "7" || sp.days === "90" || sp.days === "all" ? sp.days : "30";
  const cutoff = days === "all" ? 0 : Date.now() - Number(days) * 86_400_000;

  const { data } = await supabase.from("tickets").select("*").order("created_at", { ascending: false }).limit(5000);
  const all = (data ?? []) as Ticket[];

  const created = all.filter((t) => new Date(t.created_at).getTime() >= cutoff);
  const resolved = all.filter((t) => t.resolved_at && new Date(t.resolved_at).getTime() >= cutoff);
  const open = all.filter((t) => isOpenStatus(t.status));

  const times = resolved
    .map((t) => new Date(t.resolved_at as string).getTime() - new Date(t.created_at).getTime())
    .filter((ms) => ms >= 0)
    .sort((a, b) => a - b);
  const median = times.length ? (times.length % 2 ? times[(times.length - 1) / 2] : (times[times.length / 2 - 1] + times[times.length / 2]) / 2) : null;
  const average = times.length ? times.reduce((s, x) => s + x, 0) / times.length : null;

  const oldest = [...open].sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(0, 5);
  const tab = (active: boolean) => `btn btn-sm ${active ? "btn-primary" : "btn-outline"}`;

  const kpis: [string, string][] = [
    ["Tickets created", String(created.length)],
    ["Tickets resolved", String(resolved.length)],
    ["Median resolution time", duration(median)],
    ["Average resolution time", duration(average)],
    ["Open right now", String(open.length)],
    ["Urgent and open", String(open.filter((t) => t.priority === "urgent").length)],
    ["Open and unassigned", String(open.filter((t) => !t.assigned_to).length)],
    ["Waiting for requester", String(open.filter((t) => t.status === "waiting").length)],
  ];

  return <main className="min-h-screen bg-mist py-12">
    <div className="container">
      <Link href="/tickets" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft size={14} />All tickets</Link>
      <p className="eyebrow mt-4">TCL team portal</p>
      <h1 className="mt-3 text-3xl font-bold sm:text-4xl md:text-5xl">Ticket statistics</h1>
      <p className="mt-3 max-w-2xl text-slate-600">An overview of the IT support workload. The period applies to the figures about tickets created and resolved.</p>

      <div className="mt-6 flex flex-wrap gap-2">
        {Object.entries(PERIODS).map(([k, v]) => <Link key={k} href={`/tickets/stats?days=${k}`} className={tab(days === k)}>{v}</Link>)}
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map(([l, v]) => <div key={l} className="card p-5"><p className="text-3xl font-bold">{v}</p><p className="mt-1 text-sm text-slate-500">{l}</p></div>)}
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="card p-6"><h2 className="mb-4 font-bold">Created, by category</h2><Bars rows={count(created, (t) => CATEGORIES[t.category] ?? t.category).slice(0, 8)} /></section>
        <section className="card p-6"><h2 className="mb-4 font-bold">Created, by priority</h2><Bars rows={count(created, (t) => PRIORITIES[t.priority] ?? t.priority)} /></section>
        <section className="card p-6"><h2 className="mb-4 font-bold">Created, by department</h2><Bars rows={count(created, (t) => t.department || "—").slice(0, 8)} /></section>
        <section className="card p-6"><h2 className="mb-4 font-bold">Current status of all tickets</h2><Bars rows={count(all, (t) => STATUSES[t.status] ?? t.status)} /></section>
        <section className="card p-6"><h2 className="mb-4 font-bold">Open tickets, by assignee</h2><Bars rows={count(open, (t) => t.assigned_name ?? "Unassigned")} /></section>
        <section className="card p-6"><h2 className="mb-4 font-bold">Resolved in the period, by assignee</h2><Bars rows={count(resolved, (t) => t.assigned_name ?? "Unassigned")} /></section>
      </div>

      <section className="card mt-6 p-6">
        <h2 className="mb-4 font-bold">Oldest open tickets</h2>
        {oldest.length === 0 ? <p className="text-sm text-slate-500">No open tickets.</p> : <ul className="divide-y divide-line">
          {oldest.map((t) => <li key={t.id}>
            <Link href={`/tickets/${t.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm hover:text-brand">
              <span className="min-w-0 break-words"><strong>{ticketRef(t.number)}</strong> · {t.title}</span>
              <span className="text-slate-500">opened {fmtDateTime(t.created_at)}</span>
            </Link>
          </li>)}
        </ul>}
      </section>
    </div>
  </main>;
}
