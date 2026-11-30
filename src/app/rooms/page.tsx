import Link from "next/link";
import { ChevronLeft, ChevronRight, Clock, Plus, Users, X } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";
import { ConfirmButton } from "@/components/confirm-button";
import { RoomBookingForm } from "@/components/room-booking-form";
import { RoomSetupForm } from "@/components/room-setup-form";
import { cancelBooking } from "./actions";
import type { Booking, Room } from "@/lib/rooms";
import { addDays, fmtDay, fmtTime, isDateStr, localDate, todayLocal, toUtc, weekStart } from "@/lib/time";

export const metadata = { title: "Meeting room booking | TCL" };

export default async function RoomsPage({ searchParams }: { searchParams: Promise<{ week?: string; date?: string; room?: string }> }) {
  const sp = await searchParams;
  const { supabase, viewer } = await requireViewer("/rooms");
  if (!viewer.canBook) return <Restricted what="the meeting room booking" />;

  const today = todayLocal();
  const week = weekStart(isDateStr(sp.week) ? sp.week : isDateStr(sp.date) ? sp.date : today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const defaultDate = isDateStr(sp.date) && sp.date >= today ? sp.date : today;

  const { data: roomRows } = await supabase.from("rooms").select("id,name,location,capacity").order("name");
  const rooms = (roomRows ?? []) as Room[];
  const room = rooms.find((r) => r.id === sp.room) ?? rooms[0];

  let bookings: Booking[] = [];
  if (room) {
    const { data } = await supabase
      .from("room_bookings")
      .select("id,room_id,title,department,attendees,notes,organizer_id,organizer_name,start_at,end_at,status")
      .eq("room_id", room.id)
      .eq("status", "confirmed")
      .gte("start_at", toUtc(week, "00:00").toISOString())
      .lt("start_at", toUtc(addDays(week, 7), "00:00").toISOString())
      .order("start_at");
    bookings = (data ?? []) as Booking[];
  }

  const roomQs = room && rooms.length > 1 ? `&room=${room.id}` : "";
  const nav = (w: string) => `/rooms?week=${w}${roomQs}`;
  const now = Date.now();
  const label = `${fmtDay(days[0], { day: "numeric", month: "short" })} – ${fmtDay(days[6], { day: "numeric", month: "short", year: "numeric" })}`;

  return <main className="min-h-screen bg-[#F5F8FC] py-12">
    <div className="container">
      <p className="eyebrow">TCL team portal</p>
      <h1 className="mt-3 text-4xl font-bold md:text-5xl">Meeting room</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Check availability and book the room online. Times are in Mauritius time. You can cancel your own bookings at any time.</p>

      {rooms.length > 1 && <div className="mt-5 flex flex-wrap gap-2">
        {rooms.map((r) => <Link key={r.id} href={`/rooms?week=${week}&room=${r.id}`} className={`btn btn-sm ${r.id === room?.id ? "btn-primary" : "btn-outline"}`}>{r.name}</Link>)}
      </div>}

      {!room ? (viewer.isAdmin ? <RoomSetupForm /> : <p className="card mt-8 p-8 text-slate-600">No room is configured yet. Please contact an administrator to add a meeting room.</p>) :
      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
        <section aria-label="Weekly schedule">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">{label}</h2>
            <div className="flex items-center gap-2">
              <Link href={nav(addDays(week, -7))} aria-label="Previous week" className="btn btn-outline btn-sm !px-3"><ChevronLeft size={16} /></Link>
              <Link href={nav(weekStart(today))} className="btn btn-outline btn-sm">This week</Link>
              <Link href={nav(addDays(week, 7))} aria-label="Next week" className="btn btn-outline btn-sm !px-3"><ChevronRight size={16} /></Link>
            </div>
          </div>

          <div className="grid gap-3">
            {days.map((d) => {
              const list = bookings.filter((b) => localDate(b.start_at) === d);
              const past = d < today;
              return <div key={d} className={`card p-4 md:p-5 ${past ? "opacity-60" : ""}`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 text-base font-bold">
                    {fmtDay(d, { weekday: "long", day: "numeric", month: "short" })}
                    {d === today && <span className="badge bg-sky text-brand">Today</span>}
                  </h3>
                  {!past && <Link href={`/rooms?week=${week}&date=${d}${roomQs}#book`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"><Plus size={14} />Book</Link>}
                </div>
                {list.length === 0 ? <p className="mt-2 text-sm text-slate-400">Available all day</p> :
                <ul className="mt-3 grid gap-2">
                  {list.map((b) => {
                    const mine = b.organizer_id === viewer.id;
                    const canCancel = (mine || viewer.isAdmin) && new Date(b.end_at).getTime() > now;
                    return <li key={b.id} className={`flex items-start justify-between gap-3 rounded-2xl p-3 ${mine ? "bg-sky" : "bg-mist"}`}>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-bold"><Clock size={14} className="text-brand" />{fmtTime(b.start_at)} – {fmtTime(b.end_at)}{mine && <span className="badge bg-brand text-white">Yours</span>}</p>
                        <p className="mt-1 break-words text-sm font-semibold">{b.title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                          <span>{b.organizer_name}{b.department ? ` · ${b.department}` : ""}</span>
                          <span className="inline-flex items-center gap-1"><Users size={12} />{b.attendees}</span>
                        </p>
                        {b.notes && <p className="mt-1 break-words text-xs text-slate-500">{b.notes}</p>}
                      </div>
                      {canCancel && <form action={cancelBooking}>
                        <input type="hidden" name="id" value={b.id} />
                        <ConfirmButton message={`Cancel “${b.title}”?`} className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-500 hover:text-red-600" ><X size={16} /><span className="sr-only">Cancel booking</span></ConfirmButton>
                      </form>}
                    </li>;
                  })}
                </ul>}
              </div>;
            })}
          </div>
        </section>

        <div id="book" className="lg:sticky lg:top-24">
          <RoomBookingForm roomId={room.id} roomName={room.name} capacity={room.capacity} defaultDate={defaultDate} minDate={today} defaultDepartment={viewer.department} />
          {viewer.isAdmin && <RoomSetupForm />}
        </div>
      </div>}
    </div>
  </main>;
}
