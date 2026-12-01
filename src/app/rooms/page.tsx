import Link from "next/link";
import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";
import { RoomCalendar } from "@/components/room-calendar";
import type { Booking, Room } from "@/lib/rooms";
import { addDays, isDateStr, todayLocal, toUtc, weekStart } from "@/lib/time";

export const metadata = { title: "Meeting room booking | TCL" };

type SP = { date?: string; week?: string; room?: string; view?: string };

export default async function RoomsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase, viewer } = await requireViewer("/rooms");
  if (!viewer.canBook) return <Restricted what="the meeting room booking" />;

  const today = todayLocal();
  const selected = isDateStr(sp.date) ? sp.date : isDateStr(sp.week) ? sp.week : today;
  const week = weekStart(selected);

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

  return <main className="min-h-screen bg-[#F5F8FC] py-10">
    <div className="container">
      <p className="eyebrow">TCL team portal</p>
      <h1 className="mt-3 text-4xl font-bold md:text-5xl">Meeting room</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Check availability and book the room online. Times are in Mauritius time. You can cancel your own bookings at any time.</p>

      {rooms.length > 1 && <div className="mt-5 flex flex-wrap gap-2">
        {rooms.map((r) => <Link key={r.id} href={`/rooms?date=${selected}&room=${r.id}${sp.view ? `&view=${sp.view}` : ""}`} className={`btn btn-sm ${r.id === room?.id ? "btn-primary" : "btn-outline"}`}>{r.name}</Link>)}
      </div>}

      {!room
        ? <p className="card mt-8 p-8 text-slate-600">No meeting room is configured yet. Please contact an administrator.</p>
        : <RoomCalendar
            room={{ id: room.id, name: room.name, capacity: room.capacity }}
            multiRoom={rooms.length > 1}
            bookings={bookings}
            selectedDate={selected}
            weekStartDate={week}
            initialView={sp.view === "day" ? "day" : sp.view === "week" ? "week" : null}
            viewer={{ id: viewer.id, isAdmin: viewer.isAdmin, department: viewer.department }}
          />}
    </div>
  </main>;
}
