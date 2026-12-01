"use server";
import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/departments";
import { CLOSE_TIME, isWeekend, MAX_MINUTES, MIN_MINUTES, OPEN_TIME } from "@/lib/rooms";
import { fmtTime, isDateStr, isTimeStr, toUtc } from "@/lib/time";

export type BookingState = { ok?: boolean; error?: string; message?: string };

const refresh = () => revalidatePath("/rooms", "layout");

/** A missing database function means supabase/rooms-manage.sql has not been run yet. */
const dbMessage = (m: string) =>
  /could not find the function|schema cache/i.test(m) ? "Database not up to date: run supabase/rooms-manage.sql in the Supabase SQL Editor." : m;

/* ------------------------------------------------------------------ */
/* Rooms (admin and HR)                                                */
/* ------------------------------------------------------------------ */

function parseRoom(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const capacity = Number(formData.get("capacity") ?? 0);
  if (name.length < 2 || name.length > 100) return { error: "Room name must contain 2–100 characters." } as const;
  if (location.length > 160) return { error: "Location must be 160 characters or fewer." } as const;
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) return { error: "Capacity must be between 1 and 500." } as const;
  return { name, location: location || null, capacity } as const;
}

export async function createRoom(_prev: BookingState, formData: FormData): Promise<BookingState> {
  const session = await getViewer();
  if (!session) return { error: "Your session has expired. Please sign in again." };
  const { supabase, viewer } = session;
  if (!viewer.canManageRooms) return { error: "Only an administrator or HR can manage meeting rooms." };

  const room = parseRoom(formData);
  if ("error" in room) return { error: room.error };

  const { error } = await supabase.from("rooms").insert(room);
  if (error) return { error: error.message };

  refresh();
  return { ok: true, message: `“${room.name}” has been added. You can now book this room.` };
}

export async function updateRoom(_prev: BookingState, formData: FormData): Promise<BookingState> {
  const session = await getViewer();
  if (!session) return { error: "Your session has expired. Please sign in again." };
  const { supabase, viewer } = session;
  if (!viewer.canManageRooms) return { error: "Only an administrator or HR can manage meeting rooms." };

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Room not found." };
  const room = parseRoom(formData);
  if ("error" in room) return { error: room.error };

  const { data, error } = await supabase.from("rooms").update(room).eq("id", id).select("id");
  if (error) return { error: error.message };
  // No row back means the database refused the change (missing policy) or the room is gone.
  if (!data?.length) return { error: "The room could not be updated. Has supabase/rooms-manage.sql been run?" };

  refresh();
  return { ok: true, message: `“${room.name}” has been updated.` };
}

export async function deleteRoom(_prev: BookingState, formData: FormData): Promise<BookingState> {
  const session = await getViewer();
  if (!session) return { error: "Your session has expired. Please sign in again." };
  const { supabase, viewer } = session;
  if (!viewer.canManageRooms) return { error: "Only an administrator or HR can manage meeting rooms." };

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Room not found." };

  const { count } = await supabase
    .from("room_bookings")
    .select("id", { count: "exact", head: true })
    .eq("room_id", id)
    .eq("status", "confirmed")
    .gt("end_at", new Date().toISOString());
  if (count) return { error: `This room still has ${count} upcoming booking${count > 1 ? "s" : ""}. Cancel ${count > 1 ? "them" : "it"} first.` };

  const { error } = await supabase.rpc("delete_room", { p_id: id });
  if (error) return { error: dbMessage(error.message) };

  refresh();
  return { ok: true, message: "Room deleted." };
}

/* ------------------------------------------------------------------ */
/* Bookings                                                            */
/* ------------------------------------------------------------------ */

function parseBooking(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const date = formData.get("date");
  const start = formData.get("start");
  const end = formData.get("end");
  const department = String(formData.get("department") ?? "").trim();
  const attendees = Number(formData.get("attendees") ?? 1);
  const notes = String(formData.get("notes") ?? "").trim();

  if (title.length < 3 || title.length > 120) return { error: "Please give the meeting a title (3–120 characters)." } as const;
  if (!isDateStr(date) || !isTimeStr(start) || !isTimeStr(end)) return { error: "Please choose a date, a start time and an end time." } as const;
  if (isWeekend(date)) return { error: "The room cannot be booked on Saturdays or Sundays. Please choose a weekday." } as const;
  if (department && !(DEPARTMENTS as readonly string[]).includes(department)) return { error: "Unknown department." } as const;
  if (notes.length > 1000) return { error: "Notes are limited to 1000 characters." } as const;
  if (start < OPEN_TIME || end > CLOSE_TIME) return { error: `The room can be booked between ${OPEN_TIME} and ${CLOSE_TIME}.` } as const;

  const startAt = toUtc(date, start);
  const endAt = toUtc(date, end);
  const minutes = (endAt.getTime() - startAt.getTime()) / 60000;
  if (minutes < MIN_MINUTES) return { error: "The end time must be after the start time (minimum 15 minutes)." } as const;
  if (minutes > MAX_MINUTES) return { error: "A booking cannot be longer than 8 hours." } as const;
  if (!Number.isInteger(attendees) || attendees < 1) return { error: "Please enter the number of attendees." } as const;

  return { title, start, end, department, attendees, notes, startAt, endAt } as const;
}

export async function createBooking(_prev: BookingState, formData: FormData): Promise<BookingState> {
  const session = await getViewer();
  if (!session) return { error: "Your session has expired. Please sign in again." };
  const { supabase, viewer } = session;
  if (!viewer.canBook) return { error: "Your account is not allowed to book the room." };

  const roomId = String(formData.get("room_id") ?? "");
  if (!roomId) return { error: "Room not found." };
  const b = parseBooking(formData);
  if ("error" in b) return { error: b.error };
  if (b.startAt.getTime() < Date.now() - 5 * 60000) return { error: "That time is already in the past." };

  const { data: room } = await supabase.from("rooms").select("id,name,capacity").eq("id", roomId).maybeSingle();
  if (!room) return { error: "Room not found." };
  if (b.attendees > room.capacity) return { error: `${room.name} seats ${room.capacity} people at most.` };

  // Friendly message first; the database exclusion constraint is the real guarantee.
  const { data: clash } = await supabase
    .from("room_bookings")
    .select("title,organizer_name,start_at,end_at")
    .eq("room_id", roomId)
    .eq("status", "confirmed")
    .lt("start_at", b.endAt.toISOString())
    .gt("end_at", b.startAt.toISOString())
    .limit(1);
  if (clash?.length) {
    const c = clash[0];
    return { error: `The room is already booked ${fmtTime(c.start_at)}–${fmtTime(c.end_at)} by ${c.organizer_name} (“${c.title}”).` };
  }

  const { error } = await supabase.from("room_bookings").insert({
    room_id: roomId,
    title: b.title,
    department: b.department || null,
    attendees: b.attendees,
    notes: b.notes || null,
    organizer_id: viewer.id,
    organizer_name: viewer.name,
    start_at: b.startAt.toISOString(),
    end_at: b.endAt.toISOString(),
  });
  if (error) {
    if (error.code === "23P01") return { error: "Someone just booked that slot. Please pick another time." };
    return { error: error.message };
  }

  refresh();
  return { ok: true, message: `Booked: ${b.title}, ${b.start}–${b.end}.` };
}

export async function updateBooking(_prev: BookingState, formData: FormData): Promise<BookingState> {
  const session = await getViewer();
  if (!session) return { error: "Your session has expired. Please sign in again." };
  const { supabase, viewer } = session;
  if (!viewer.canBook) return { error: "Your account is not allowed to book the room." };

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Booking not found." };

  const { data: current } = await supabase
    .from("room_bookings")
    .select("id,room_id,organizer_id,status,start_at,end_at")
    .eq("id", id)
    .maybeSingle();
  if (!current || current.status !== "confirmed") return { error: "This booking no longer exists." };
  if (current.organizer_id !== viewer.id && !viewer.isAdmin) return { error: "You can only edit your own bookings." };
  if (new Date(current.end_at).getTime() <= Date.now()) return { error: "A booking that is already over cannot be edited." };

  const b = parseBooking(formData);
  if ("error" in b) return { error: b.error };
  // A meeting already under way keeps its start time; any other start must not be in the past.
  const startChanged = b.startAt.getTime() !== new Date(current.start_at).getTime();
  if (startChanged && b.startAt.getTime() < Date.now() - 5 * 60000) return { error: "That time is already in the past." };
  if (b.endAt.getTime() <= Date.now()) return { error: "The end time is already in the past." };

  const { data: room } = await supabase.from("rooms").select("id,name,capacity").eq("id", current.room_id).maybeSingle();
  if (!room) return { error: "Room not found." };
  if (b.attendees > room.capacity) return { error: `${room.name} seats ${room.capacity} people at most.` };

  const { data: clash } = await supabase
    .from("room_bookings")
    .select("title,organizer_name,start_at,end_at")
    .eq("room_id", current.room_id)
    .eq("status", "confirmed")
    .neq("id", id)
    .lt("start_at", b.endAt.toISOString())
    .gt("end_at", b.startAt.toISOString())
    .limit(1);
  if (clash?.length) {
    const c = clash[0];
    return { error: `The room is already booked ${fmtTime(c.start_at)}–${fmtTime(c.end_at)} by ${c.organizer_name} (“${c.title}”).` };
  }

  const { error } = await supabase.rpc("update_room_booking", {
    p_id: id,
    p_title: b.title,
    p_department: b.department || null,
    p_attendees: b.attendees,
    p_notes: b.notes || null,
    p_start: b.startAt.toISOString(),
    p_end: b.endAt.toISOString(),
  });
  if (error) {
    if (error.code === "23P01") return { error: "Someone just booked that slot. Please pick another time." };
    return { error: dbMessage(error.message) };
  }

  refresh();
  return { ok: true, message: `Updated: ${b.title}, ${b.start}–${b.end}.` };
}

export async function cancelBooking(formData: FormData) {
  const session = await getViewer();
  if (!session) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await session.supabase.rpc("cancel_room_booking", { p_id: id });
  refresh();
}
