"use client";
import { useActionState, useEffect, useRef } from "react";
import { Plus, Save } from "lucide-react";
import { createRoom, updateRoom, type BookingState } from "@/app/rooms/actions";
import type { Room } from "@/lib/rooms";

/** Add a room, or edit one when `room` is given. */
export function RoomForm({ room, onSuccess }: { room?: Room; onSuccess: (message: string) => void }) {
  const [state, action, pending] = useActionState<BookingState, FormData>(room ? updateRoom : createRoom, {});
  const done = useRef(onSuccess);
  done.current = onSuccess;

  useEffect(() => {
    if (state.ok) done.current(state.message ?? "Saved.");
  }, [state]);

  return (
    <form action={action} className="grid gap-4">
      <div>
        <h2 className="pr-10 text-2xl font-bold">{room ? "Edit room" : "Add a room"}</h2>
        <p className="mt-1 text-sm text-slate-500">{room ? "Changes apply to the calendar straight away." : "Once added, HR, Admin and Managers can book it."}</p>
      </div>
      {room && <input type="hidden" name="id" value={room.id} />}
      <label className="label">Room name
        <input className="input" name="name" required minLength={2} maxLength={100} defaultValue={room?.name} placeholder="e.g. Main Meeting Room" autoFocus />
      </label>
      <label className="label">Location <span className="font-normal text-slate-400">(optional)</span>
        <input className="input" name="location" maxLength={160} defaultValue={room?.location ?? ""} placeholder="e.g. Level 2" />
      </label>
      <label className="label">Capacity
        <input className="input" type="number" name="capacity" min={1} max={500} defaultValue={room?.capacity ?? 10} required />
      </label>
      {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="btn btn-primary w-full">
        {room ? <Save size={16} /> : <Plus size={16} />}
        {room ? (pending ? "Saving…" : "Save changes") : (pending ? "Adding…" : "Add room")}
      </button>
    </form>
  );
}
