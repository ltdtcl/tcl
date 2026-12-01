import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { getEventDetail } from "@/lib/gallery";
import { fmtDay } from "@/lib/time";

const fmtEventDate = (d: string) =>
  fmtDay(d, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export const revalidate = 0;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const ev = await getEventDetail((await params).id);
  return { title: ev ? `${ev.title} | TCL Gallery` : "Gallery | TCL", description: ev?.description ?? undefined };
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const ev = await getEventDetail((await params).id);
  if (!ev) notFound();
  return <main className="container pb-8 pt-10 md:pt-14">
    <Link href="/gallery" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft size={14} />All events</Link>
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <span className="rounded-full bg-sky px-3 py-1 text-xs font-semibold text-brand">{ev.category || "TCL moments"}</span>
      {ev.date && <span className="inline-flex items-center gap-1 text-sm text-slate-500"><CalendarDays size={14} />{fmtEventDate(ev.date)}</span>}
    </div>
    <h1 className="mt-4 max-w-4xl text-3xl font-bold leading-[1.1] sm:text-4xl md:text-6xl">{ev.title}</h1>
    {ev.description && <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">{ev.description}</p>}
    <p className="mt-3 text-sm text-slate-400">{ev.count} photo{ev.count > 1 ? "s" : ""}</p>

    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {ev.photos.map((p) => <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" className="card group block aspect-[4/3] overflow-hidden bg-sky">
        {p.url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.url} alt={`${ev.title} — photo`} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /> : null}
      </a>)}
    </div>
  </main>;
}
