"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, ChevronLeft, ChevronRight, Clock, Pencil, Plus, Users } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { Modal } from "@/components/modal";
import { RoomBookingForm } from "@/components/room-booking-form";
import { cancelBooking } from "@/app/rooms/actions";
import { CLOSE_TIME, followingWeekday, isWeekend, nextWeekday, OPEN_TIME, prevWeekday, type Booking } from "@/lib/rooms";
import { addDays, fmtDay, fmtTime, localDate, todayLocal, weekStart } from "@/lib/time";

type View = "week" | "day" | "month";
type Draft = { date: string; start: string; end: string };

const HOUR_PX = 48;
const SNAP = 15; // minutes
const DEFAULT_LEN = 60;
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const START = toMin(OPEN_TIME);
const END = toMin(CLOSE_TIME);
const GRID_H = ((END - START) / 60) * HOUR_PX;
const y = (min: number) => ((min - START) / 60) * HOUR_PX;
const bookingMin = (iso: string) => toMin(fmtTime(iso));
const VIEWS: { id: View; label: string }[] = [{ id: "week", label: "Week" }, { id: "day", label: "Day" }, { id: "month", label: "Month" }];
const shiftMonth = (date: string, n: number) => {
  const [yy, mm] = date.split("-").map(Number);
  return new Date(Date.UTC(yy, mm - 1 + n, 1, 12)).toISOString().slice(0, 10);
};

export function RoomCalendar(props: {
  room: { id: string; name: string; capacity: number };
  multiRoom: boolean;
  bookings: Booking[];
  selectedDate: string;
  weekStartDate: string;
  initialView: View | null;
  viewer: { id: string; isAdmin: boolean; department: string | null };
}) {
  const router = useRouter();
  const { room, bookings, selectedDate, weekStartDate, viewer } = props;
  const today = todayLocal();
  const [view, setView] = useState<View>(props.initialView ?? "week");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [detail, setDetail] = useState<Booking | null>(null);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [hover, setHover] = useState<{ date: string; min: number } | null>(null);
  const [nowMin, setNowMin] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // On a phone, open on the day view unless the URL says otherwise.
  useEffect(() => {
    if (!props.initialView && window.matchMedia("(max-width: 767px)").matches) setView("day");
  }, [props.initialView]);

  useEffect(() => {
    const tick = () => setNowMin(toMin(fmtTime(new Date().toISOString())));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  const roomQs = props.multiRoom ? `&room=${room.id}` : "";
  const go = useCallback((date: string, v: View, replace = false) => {
    const url = `/rooms?date=${date}&view=${v}${roomQs}`;
    if (replace) router.replace(url, { scroll: false }); else router.push(url, { scroll: false });
  }, [router, roomQs]);

  const days = view === "week" ? Array.from({ length: 5 }, (_, i) => addDays(weekStartDate, i)) : [nextWeekday(selectedDate)];
  const label = view === "week"
    ? `${fmtDay(days[0], { day: "numeric", month: "short" })} – ${fmtDay(days[4], { day: "numeric", month: "short", year: "numeric" })}`
    : view === "day"
      ? fmtDay(days[0], { weekday: "long", day: "numeric", month: "long", year: "numeric" })
      : fmtDay(selectedDate, { month: "long", year: "numeric" });
  const prevDate = view === "week" ? addDays(selectedDate, -7) : view === "day" ? prevWeekday(days[0]) : shiftMonth(selectedDate, -1);
  const nextDate = view === "week" ? addDays(selectedDate, 7) : view === "day" ? followingWeekday(days[0]) : shiftMonth(selectedDate, 1);
  const unit = view === "week" ? "week" : view === "day" ? "day" : "month";

  // Month grid: Monday–Friday rows, only the weeks that contain a weekday of this month.
  const monthPrefix = selectedDate.slice(0, 7);
  const weeks: string[][] = [];
  if (view === "month") {
    const first = `${monthPrefix}-01`;
    const [yy, mm] = monthPrefix.split("-").map(Number);
    const last = new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
    for (let mon = weekStart(first); mon <= last; mon = addDays(mon, 7)) {
      const row = Array.from({ length: 5 }, (_, i) => addDays(mon, i));
      if (row.some((d) => d.startsWith(monthPrefix))) weeks.push(row);
    }
  }

  const isPast = (date: string, startMin: number) => date < today || (date === today && nowMin !== null && startMin < nowMin);

  function slotFromClick(date: string, e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const raw = START + Math.floor(((e.clientY - rect.top) / HOUR_PX) * (60 / SNAP)) * SNAP;
    return Math.max(START, Math.min(raw, END - SNAP));
  }

  function openSlot(date: string, start: number) {
    if (isPast(date, start)) return;
    const end = Math.min(start + DEFAULT_LEN, END);
    setDraft({ date, start: hhmm(start), end: hhmm(end) });
  }

  function draftFor(date: string): Draft | null {
    let d = isWeekend(date) ? nextWeekday(date) : date;
    if (d < today) d = nextWeekday(today);
    let start = START;
    if (d === today && nowMin !== null) start = Math.max(START, Math.ceil(nowMin / 30) * 30);
    if (start + DEFAULT_LEN > END) {
      if (d === today) { d = followingWeekday(today); start = START; } else start = END - DEFAULT_LEN;
    }
    return { date: d, start: hhmm(start), end: hhmm(start + DEFAULT_LEN) };
  }

  const openBookButton = () => setDraft(draftFor(view === "day" ? days[0] : selectedDate));

  function done(message: string) {
    setDraft(null);
    setEditing(null);
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 5000);
  }

  const hours = Array.from({ length: (END - START) / 60 + 1 }, (_, i) => START + i * 60);

  return <section aria-label="Meeting room calendar" className="mt-8">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => go(prevDate, view)} aria-label={`Previous ${unit}`} className="btn btn-outline btn-sm !px-3"><ChevronLeft size={16} /></button>
        <button type="button" onClick={() => go(today, view)} className="btn btn-outline btn-sm">Today</button>
        <button type="button" onClick={() => go(nextDate, view)} aria-label={`Next ${unit}`} className="btn btn-outline btn-sm !px-3"><ChevronRight size={16} /></button>
        <h2 className="order-last w-full text-lg font-bold sm:order-none sm:ml-1 sm:w-auto md:text-xl">{label}</h2>
      </div>
      <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
        <div className="inline-flex overflow-hidden rounded-full border border-[#D5DBEA] bg-white text-[13px] font-semibold">
          {VIEWS.map((v) => <button key={v.id} type="button" onClick={() => { setView(v.id); go(selectedDate, v.id, true); }}
            className={`px-4 py-2 ${view === v.id ? "bg-sky text-brand" : "text-slate-600 hover:bg-mist"}`}>{v.label}</button>)}
        </div>
        <button type="button" onClick={openBookButton} className="btn btn-primary btn-sm"><CalendarPlus size={16} />Book the room</button>
      </div>
    </div>

    {toast && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{toast}</p>}

    <div className="card overflow-hidden !rounded-2xl">
      {view === "month" ? <div>
        <div className="grid grid-cols-5 border-b border-line">
          {weeks[0]?.map((d) => <div key={d} className="py-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">{fmtDay(d, { weekday: "short" })}</div>)}
        </div>
        {weeks.map((row) => <div key={row[0]} className="grid grid-cols-5">
          {row.map((d) => {
            const inMonth = d.startsWith(monthPrefix);
            const list = bookings.filter((b) => localDate(b.start_at) === d);
            const past = d < today;
            const shown = list.slice(0, 3);
            return <div key={d} onClick={() => { if (!past) setDraft(draftFor(d)); }}
              className={`min-h-[72px] border-l border-t border-line p-1 sm:p-1.5 first:border-l-0 md:min-h-[116px] ${past || !inMonth ? "bg-slate-50" : "cursor-pointer hover:bg-sky/30"} ${d === today ? "!bg-sky/40" : ""}`}>
              <button type="button" onClick={(e) => { e.stopPropagation(); setView("day"); go(d, "day"); }}
                className={`mb-1 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${d === today ? "bg-brand text-white" : inMonth ? "text-ink hover:bg-mist" : "text-slate-400"}`}>{fmtDay(d, { day: "numeric" })}</button>
              {list.length > 0 && <button type="button" onClick={(e) => { e.stopPropagation(); setView("day"); go(d, "day"); }}
                className={`mx-auto mt-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-white md:hidden ${inMonth ? "" : "opacity-60"}`}
                aria-label={`${list.length} booking${list.length > 1 ? "s" : ""}`}>{list.length}</button>}
              <div className={`hidden gap-1 md:grid ${inMonth ? "" : "opacity-60"}`}>
                {shown.map((b) => <button key={b.id} type="button" onClick={(e) => { e.stopPropagation(); setDetail(b); }}
                  className={`block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] leading-tight ${b.organizer_id === viewer.id ? "bg-sky text-[#1E3FB8]" : "bg-slate-100 text-ink"}`}>
                  <span className="font-semibold">{fmtTime(b.start_at)}</span> {b.title}
                </button>)}
                {list.length > shown.length && <button type="button" onClick={(e) => { e.stopPropagation(); setView("day"); go(d, "day"); }}
                  className="text-left text-[11px] font-semibold text-brand hover:underline">+{list.length - shown.length} more</button>}
              </div>
            </div>;
          })}
        </div>)}
      </div> : <div className={view === "week" ? "overflow-x-auto" : ""}><div className={view === "week" ? "min-w-[640px]" : ""}>
      <div className="grid border-b border-line" style={{ gridTemplateColumns: `48px repeat(${days.length},minmax(0,1fr))` }}>
        <div />
        {days.map((d) => {
          const isToday = d === today;
          return <button key={d} type="button" onClick={() => { if (view === "week") { setView("day"); go(d, "day", true); } }}
            className={`py-2 text-center text-xs text-slate-500 ${view === "week" ? "hover:bg-mist" : "cursor-default"}`}>
            <span className="block uppercase tracking-wide">{fmtDay(d, { weekday: "short" })}</span>
            <span className={`mx-auto mt-0.5 flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold ${isToday ? "bg-brand text-white" : "text-ink"}`}>{fmtDay(d, { day: "numeric" })}</span>
          </button>;
        })}
      </div>

      <div className="grid pt-3" style={{ gridTemplateColumns: `48px repeat(${days.length},minmax(0,1fr))` }}>
        <div className="relative" style={{ height: GRID_H }}>
          {hours.map((m) => <span key={m} className="absolute right-2 -translate-y-1/2 text-[11px] text-slate-400" style={{ top: y(m) }}>{hhmm(m)}</span>)}
        </div>

        {days.map((d) => {
          const list = bookings.filter((b) => localDate(b.start_at) === d);
          const isToday = d === today;
          return <div key={d}
            className={`relative cursor-pointer border-l border-line ${d < today ? "bg-slate-50" : isToday ? "bg-sky/40" : ""}`}
            style={{ height: GRID_H }}
            onMouseMove={(e) => { const m = slotFromClick(d, e); setHover((h) => (h && h.date === d && h.min === m ? h : { date: d, min: m })); }}
            onMouseLeave={() => setHover(null)}
            onClick={(e) => openSlot(d, slotFromClick(d, e))}
            >
            {hours.map((m) => <div key={m} className="pointer-events-none absolute inset-x-0 border-t border-line" style={{ top: y(m) }} />)}

            {hover && hover.date === d && !isPast(d, hover.min) && (() => {
              const end = Math.min(hover.min + DEFAULT_LEN, END);
              return <div className="pointer-events-none absolute inset-x-0.5 flex items-center justify-center gap-1 rounded-lg border-2 border-dashed border-brand/50 text-[11px] font-semibold text-brand"
                style={{ top: y(hover.min), height: ((end - hover.min) / 60) * HOUR_PX - 2 }}><Plus size={12} />{hhmm(hover.min)}</div>;
            })()}

            {list.map((b) => {
              const s = Math.max(bookingMin(b.start_at), START);
              const e = Math.min(bookingMin(b.end_at), END);
              const h = Math.max(((e - s) / 60) * HOUR_PX - 2, 20);
              const mine = b.organizer_id === viewer.id;
              return <button key={b.id} type="button" onClick={(ev) => { ev.stopPropagation(); setDetail(b); }}
                className={`absolute inset-x-0.5 z-[1] overflow-hidden rounded-lg border px-1.5 py-1 text-left text-[11px] leading-tight ${mine ? "border-[#BFD0FF] bg-sky text-[#1E3FB8]" : "border-slate-200 bg-slate-100 text-ink"} hover:brightness-95`}
                style={{ top: y(s), height: h }}>
                <span className="block truncate font-semibold">{b.title}</span>
                {h >= 34 && <span className="block truncate opacity-80">{fmtTime(b.start_at)} – {fmtTime(b.end_at)}</span>}
                {h >= 52 && <span className="block truncate opacity-70">{b.organizer_name}</span>}
              </button>;
            })}

            {isToday && nowMin !== null && nowMin >= START && nowMin <= END && <div className="pointer-events-none absolute inset-x-0 z-[2] border-t-2 border-red-500" style={{ top: y(nowMin) }}>
              <span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-red-500" />
            </div>}
          </div>;
        })}
      </div>

      </div></div>}

      <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-4 py-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-sky ring-1 ring-[#BFD0FF]" />Your bookings</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-slate-100 ring-1 ring-slate-200" />Booked by others</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded border-2 border-dashed border-brand/50" />Click an empty slot to book · open {OPEN_TIME}–{CLOSE_TIME}</span>
      </div>
    </div>

    {draft && <Modal label="Book the meeting room" onClose={() => setDraft(null)}>
      <RoomBookingForm key={`${draft.date}-${draft.start}`} roomId={room.id} roomName={room.name} capacity={room.capacity}
        defaultDate={draft.date} minDate={today} defaultStart={draft.start} defaultEnd={draft.end}
        defaultDepartment={viewer.department} onSuccess={done} />
    </Modal>}

    {editing && <Modal label="Edit booking" onClose={() => setEditing(null)}>
      <RoomBookingForm key={editing.id} roomId={room.id} roomName={room.name} capacity={room.capacity}
        defaultDate={localDate(editing.start_at)} minDate={today}
        defaultStart={fmtTime(editing.start_at)} defaultEnd={fmtTime(editing.end_at)}
        defaultDepartment={viewer.department}
        booking={{ id: editing.id, title: editing.title, department: editing.department, attendees: editing.attendees, notes: editing.notes }}
        onSuccess={done} />
    </Modal>}

    {detail && (() => {
      const b = detail;
      const mine = b.organizer_id === viewer.id;
      const canCancel = (mine || viewer.isAdmin) && new Date(b.end_at).getTime() > Date.now();
      return <Modal label="Booking details" onClose={() => setDetail(null)}>
        <p className="eyebrow">{mine ? "Your booking" : "Booking"}</p>
        <h2 className="mt-2 break-words pr-10 text-2xl font-bold">{b.title}</h2>
        <ul className="mt-4 grid gap-2 text-sm text-slate-600">
          <li className="flex items-center gap-2"><Clock size={15} className="text-brand" />{fmtDay(localDate(b.start_at), { weekday: "long", day: "numeric", month: "long" })} · {fmtTime(b.start_at)} – {fmtTime(b.end_at)}</li>
          <li className="flex items-center gap-2"><Users size={15} className="text-brand" />{b.attendees} attendee{b.attendees > 1 ? "s" : ""}</li>
          <li>Booked by <strong className="text-ink">{b.organizer_name}</strong>{b.department ? ` · ${b.department}` : ""}</li>
        </ul>
        {b.notes && <p className="mt-4 break-words rounded-xl bg-mist p-3 text-sm leading-6 text-slate-600">{b.notes}</p>}
        <div className="mt-6 flex flex-wrap gap-2">
          {canCancel && <button type="button" onClick={() => { setEditing(b); setDetail(null); }} className="btn btn-outline btn-sm"><Pencil size={14} />Edit</button>}
          {canCancel && <form action={async (fd: FormData) => { await cancelBooking(fd); setDetail(null); }}>
            <input type="hidden" name="id" value={b.id} />
            <ConfirmButton message={`Cancel “${b.title}”?`} className="btn btn-outline btn-sm !border-red-200 !text-red-700">Cancel booking</ConfirmButton>
          </form>}
          <button type="button" onClick={() => setDetail(null)} className="btn btn-outline btn-sm">Close</button>
        </div>
      </Modal>;
    })()}
  </section>;
}
