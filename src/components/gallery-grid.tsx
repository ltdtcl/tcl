"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarDays, Images } from "lucide-react";
import type { GalleryEvent } from "@/lib/gallery";
import { fmtDay } from "@/lib/time";

const FALLBACK = "TCL moments";
export const fmtEventDate = (d: string) => fmtDay(d, { day: "numeric", month: "long", year: "numeric" });

export function GalleryGrid({ events }: { events: GalleryEvent[] }) {
  const cats = useMemo(() => ["All", ...Array.from(new Set(events.map((e) => e.category || FALLBACK)))], [events]);
  const [active, setActive] = useState("All");
  const [visible, setVisible] = useState(9);
  const shown = active === "All" ? events : events.filter((e) => (e.category || FALLBACK) === active);
  return <div>
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="mr-1 text-slate-500">Categories</span>
      {cats.map((c) => <button key={c} type="button" onClick={() => { setActive(c); setVisible(9); }} className={`rounded-full px-4 py-2 font-semibold transition ${active === c ? "bg-gradient-to-r from-brand to-violet text-white shadow-md" : "border border-line bg-white text-slate-700 hover:bg-sky"}`}>{c}</button>)}
    </div>
    <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {shown.slice(0, visible).map((e) => <Link key={e.id} href={`/gallery/${e.id}`} className="card group flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1.5">
        <div className="relative aspect-[4/3] overflow-hidden bg-sky">
          {e.cover ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={e.cover} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /> : null}
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-ink/75 px-3 py-1 text-xs font-semibold text-white"><Images size={12} />{e.count}</span>
        </div>
        <div className="flex flex-1 flex-col p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-sky px-3 py-1 text-xs font-semibold text-brand">{e.category || FALLBACK}</span>
            {e.date && <span className="inline-flex items-center gap-1 text-xs text-slate-500"><CalendarDays size={12} />{fmtEventDate(e.date)}</span>}
          </div>
          <h2 className="mt-3 text-lg font-bold leading-snug">{e.title}</h2>
          {e.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{e.description}</p>}
        </div>
      </Link>)}
    </div>
    {visible < shown.length && <div className="mt-10 text-center"><button type="button" onClick={() => setVisible(visible + 9)} className="btn btn-outline">Load more</button></div>}
  </div>;
}
