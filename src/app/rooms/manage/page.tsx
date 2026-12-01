import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";
import { RoomManager } from "@/components/room-manager";
import type { Room } from "@/lib/rooms";

export const metadata = { title: "List of rooms | TCL" };

export default async function ManageRoomsPage() {
  const { supabase, viewer } = await requireViewer("/rooms/manage");
  if (!viewer.canManageRooms) return <Restricted what="room management" />;

  const { data: roomRows } = await supabase.from("rooms").select("id,name,location,capacity").order("name");
  const { data: upcomingRows } = await supabase
    .from("room_bookings")
    .select("room_id")
    .eq("status", "confirmed")
    .gt("end_at", new Date().toISOString());

  const upcoming = new Map<string, number>();
  for (const b of upcomingRows ?? []) upcoming.set(b.room_id, (upcoming.get(b.room_id) ?? 0) + 1);
  const rooms = ((roomRows ?? []) as Room[]).map((r) => ({ ...r, upcoming: upcoming.get(r.id) ?? 0 }));

  return <main className="min-h-screen bg-[#F5F8FC] py-10">
    <div className="container max-w-3xl">
      <Link href="/rooms" className="btn btn-outline btn-sm"><ArrowLeft size={14} />Back to the calendar</Link>
      <p className="eyebrow mt-6">TCL team portal</p>
      <h1 className="mt-3 text-3xl font-bold sm:text-4xl md:text-5xl">List of rooms</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Add, edit or delete the meeting rooms. A room with upcoming bookings cannot be deleted until they are cancelled.</p>
      <RoomManager rooms={rooms} />
    </div>
  </main>;
}
