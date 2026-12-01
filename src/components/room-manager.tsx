"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { DoorOpen, MapPin, Pencil, Plus, Trash2, Users } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { Modal } from "@/components/modal";
import { RoomForm } from "@/components/room-form";
import { deleteRoom, type BookingState } from "@/app/rooms/actions";
import type { Room } from "@/lib/rooms";

type RoomRow = Room & { upcoming: number };

function DeleteRoom({ room, onDone }: { room: RoomRow; onDone: (message: string) => void }) {
  const [state, action, pending] = useActionState<BookingState, FormData>(deleteRoom, {});
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => { if (state.ok) done.current(state.message ?? "Room deleted."); }, [state]);

  return <form action={action}>
    <input type="hidden" name="id" value={room.id} />
    <ConfirmButton
      message={`Delete “${room.name}”? Its past bookings will be deleted with it. This cannot be undone.`}
      className="btn btn-outline btn-sm !border-red-200 !text-red-700">
      <Trash2 size={14} />{pending ? "Deleting…" : "Delete"}
    </ConfirmButton>
    {state.error && <p role="alert" className="mt-2 max-w-xs rounded-xl bg-red-50 p-2 text-xs text-red-700">{state.error}</p>}
  </form>;
}

export function RoomManager({ rooms }: { rooms: RoomRow[] }) {
  const [form, setForm] = useState<"new" | RoomRow | null>(null);
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function done(message: string) {
    setForm(null);
    setToast(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 5000);
  }

  return <section aria-label="List of rooms" className="mt-8">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-slate-500">{rooms.length} room{rooms.length === 1 ? "" : "s"}</p>
      <button type="button" onClick={() => setForm("new")} className="btn btn-primary btn-sm"><Plus size={16} />Add a room</button>
    </div>

    {toast && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{toast}</p>}

    {rooms.length === 0
      ? <p className="card p-8 text-slate-600">No room yet. Add the first one to open bookings.</p>
      : <ul className="grid gap-3">
        {rooms.map((r) => <li key={r.id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky text-brand"><DoorOpen size={20} /></span>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold">{r.name}</h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                <span className="inline-flex items-center gap-1.5"><Users size={14} />{r.capacity} seats</span>
                {r.location && <span className="inline-flex items-center gap-1.5"><MapPin size={14} />{r.location}</span>}
                <span>{r.upcoming} upcoming booking{r.upcoming === 1 ? "" : "s"}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-start gap-2">
            <button type="button" onClick={() => setForm(r)} className="btn btn-outline btn-sm"><Pencil size={14} />Edit</button>
            <DeleteRoom room={r} onDone={done} />
          </div>
        </li>)}
      </ul>}

    {form && <Modal label={form === "new" ? "Add a room" : "Edit room"} onClose={() => setForm(null)}>
      <RoomForm key={form === "new" ? "new" : form.id} room={form === "new" ? undefined : form} onSuccess={done} />
    </Modal>}
  </section>;
}
