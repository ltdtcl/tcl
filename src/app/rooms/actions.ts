"use server";
import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/departments";
import { CLOSE_TIME, isWeekend, MAX_MINUTES, MIN_MINUTES, OPEN_TIME } from "@/lib/rooms";
import { fmtTime, isDateStr, isTimeStr, toUtc } from "@/lib/time";

export type BookingState = { ok?: boolean; error?: string; message?: string };

export async function createRoom(_prev: BookingState, formData: FormData): Promise<BookingState> {
  const session = await getViewer();
  if (!session) return { error: "Your session has expired. Please sign in again." };
  const { supabase, viewer } = session;
  if (!viewer.isAdmin) return { error: "Only an administrator can create a meeting room." };

  const name = String(formData.get("name") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const capacity = Number(formData.get("capacity") ?? 0);
  if (name.length < 2 || name.length > 100) return { error: "Room name must contain 2–100 characters." };
  if (location.length > 160) return { error: "Location must be 160 characters or fewer." };
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) return { error: "Capacity must be between 1 and 500." };

  const { error } = await supabase.from("rooms").insert({
    name,
    location: location || null,
    capacity,
  });
  if (error) return { error: error.message };

  revalidatePath("/rooms");
  return { ok: true, message: `“${name}” has been created. You can now book this room.` };
}

export async function createBooking(_prev: BookingState, formData: FormData): Promise<BookingState> {
  const session = await getViewer();
  if (!session) return { error: "Your session has expired. Please sign in again." };
  const { supabase, viewer } = session;
  if (!viewer.canBook) return { error: "Your account is not allowed to book the room." };

  const roomId = String(formData.get("room_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const date = formData.get("date");
  const start = formData.get("start");
  const end = formData.get("end");
  const department = String(formData.get("department") ?? "").trim();
  const attendees = Number(formData.get("attendees") ?? 1);
  const notes = String(formData.get("notes") ?? "").trim();

  if (!roomId) return { error: "Room not found." };
  if (title.length < 3 || title.length > 120) return { error: "Please give the meeting a title (3–120 characters)." };
  if (!isDateStr(date) || !isTimeStr(start) || !isTimeStr(end)) return { error: "Please choose a date, a start time and an end time." };
  if (isWeekend(date)) return { error: "The room cannot be booked on Saturdays or Sundays. Please choose a weekday." };
  if (department && !(DEPARTMENTS as readonly string[]).includes(department)) return { error: "Unknown department." };
  if (notes.length > 1000) return { error: "Notes are limited to 1000 characters." };
  if (start < OPEN_TIME || end > CLOSE_TIME) return { error: `The room can be booked between ${OPEN_TIME} and ${CLOSE_TIME}.` };

  const startAt = toUtc(date, start);
  const endAt = toUtc(date, end);
  const minutes = (endAt.getTime() - startAt.getTime()) / 60000;
  if (minutes < MIN_MINUTES) return { error: "The end time must be after the start time (minimum 15 minutes)." };
  if (minutes > MAX_MINUTES) return { error: "A booking cannot be longer than 8 hours." };
  if (startAt.getTime() < Date.now() - 5 * 60000) return { error: "That time is already in the past." };

  const { data: room } = await supabase.from("rooms").select("id,name,capacity").eq("id", roomId).maybeSingle();
  if (!room) return { error: "Room not found." };
  if (!Number.isInteger(attendees) || attendees < 1) return { error: "Please enter the number of attendees." };
  if (attendees > room.capacity) return { error: `${room.name} seats ${room.capacity} people at most.` };

  // Friendly message first; the database exclusion constraint is the real guarantee.
  const { data: clash } = await supabase
    .from("room_bookings")
    .select("title,organizer_name,start_at,end_at")
    .eq("room_id", roomId)
    .eq("status", "confirmed")
    .lt("start_at", endAt.toISOString())
    .gt("end_at", startAt.toISOString())
    .limit(1);
  if (clash?.length) {
    const c = clash[0];
    return { error: `The room is already booked ${fmtTime(c.start_at)}–${fmtTime(c.end_at)} by ${c.organizer_name} (“${c.title}”).` };
  }

  const { error } = await supabase.from("room_bookings").insert({
    room_id: roomId,
    title,
    department: department || null,
    attendees,
    notes: notes || null,
    organizer_id: viewer.id,
    organizer_name: viewer.name,
    start_at: startAt.toISOString(),
    end_at: endAt.toISOString(),
  });
  if (error) {
    if (error.code === "23P01") return { error: "Someone just booked that slot. Please pick another time." };
    return { error: error.message };
  }

  revalidatePath("/rooms");
  return { ok: true, message: `Booked: ${title}, ${start}–${end}.` };
}

export async function cancelBooking(formData: FormData) {
  const session = await getViewer();
  if (!session) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await session.supabase.rpc("cancel_room_booking", { p_id: id });
  revalidatePath("/rooms");
}
