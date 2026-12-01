import Link from "next/link";
import { List } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";
import { RoomCalendar } from "@/components/room-calendar";
import { RoomSelect } from "@/components/room-select";
import { nextWeekday, type Booking, type Room } from "@/lib/rooms";
import { addDays, isDateStr, todayLocal, toUtc, weekStart } from "@/lib/time";

export const metadata = { title: "Meeting room booking | TCL" };

type SP = { date?: string; week?: string; room?: string; view?: string };

export default async function RoomsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase, viewer } = await requireViewer("/rooms");
  if (!viewer.canBook) return <Restricted what="the meeting room booking" />;

  const today = todayLocal();
  const view = sp.view === "day" || sp.view === "month" ? sp.view : "week";
  const requested = isDateStr(sp.date) ? sp.date : isDateStr(sp.week) ? sp.week : today;
  // Saturdays and Sundays do not exist in the calendar: jump to the following Monday.
  const selected = view === "month" ? requested : nextWeekday(requested);
  const week = weekStart(selected);

  // Data range: the visible week, or the whole month grid (from the Monday before the 1st).
  let from = week;
  let to = addDays(week, 7);
  if (view === "month") {
    const [y, m] = selected.split("-").map(Number);
    const first = `${selected.slice(0, 8)}01`;
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    from = weekStart(first);
    to = addDays(weekStart(last), 7);
  }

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
      .gte("start_at", toUtc(from, "00:00").toISOString())
      .lt("start_at", toUtc(to, "00:00").toISOString())
      .order("start_at");
    bookings = (data ?? []) as Booking[];
  }

  return <main className="min-h-screen bg-[#F5F8FC] py-10">
    <div className="container">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">TCL team portal</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl md:text-5xl">{rooms.length > 1 ? "Meeting rooms" : "Meeting room"}</h1>
        </div>
        {viewer.canManageRooms && <Link href="/rooms/manage" className="btn btn-outline btn-sm mt-3"><List size={16} />List of rooms</Link>}
      </div>
      <p className="mt-3 max-w-2xl text-slate-600">Check availability and book {rooms.length > 1 ? "a room" : "the room"} online. Times are in Mauritius time. You can cancel or edit your own bookings at any time.</p>

      {/* One room: nothing to choose. Several rooms: a dropdown. */}
      {rooms.length > 1 && room && <RoomSelect
        rooms={rooms.map((r) => ({ id: r.id, name: r.name, location: r.location, capacity: r.capacity }))}
        currentId={room.id}
        date={selected}
        view={sp.view}
      />}

      {!room
        ? <p className="card mt-8 p-8 text-slate-600">No meeting room is configured yet. {viewer.canManageRooms ? <Link href="/rooms/manage" className="font-semibold text-brand hover:underline">Add the first room</Link> : "Please contact an administrator."}</p>
        : <RoomCalendar
            room={{ id: room.id, name: room.name, capacity: room.capacity }}
            multiRoom={rooms.length > 1}
            bookings={bookings}
            selectedDate={selected}
            weekStartDate={week}
            initialView={sp.view === "day" || sp.view === "week" || sp.view === "month" ? sp.view : null}
            viewer={{ id: viewer.id, isAdmin: viewer.isAdmin, department: viewer.department }}
          />}
    </div>
  </main>;
}
