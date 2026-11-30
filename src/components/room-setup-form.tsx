"use client";
import { useActionState, useEffect, useRef } from "react";
import { Plus } from "lucide-react";
import { createRoom, type BookingState } from "@/app/rooms/actions";

export function RoomSetupForm() {
  const [state, action, pending] = useActionState<BookingState, FormData>(createRoom, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="card mt-8 grid gap-4 p-6">
      <div>
        <h2 className="text-xl font-bold">Create a meeting room</h2>
        <p className="mt-1 text-sm text-slate-500">Add the room details. Once created, HR, Admin and Managers can book it.</p>
      </div>
      <label className="label">Room name
        <input className="input" name="name" required minLength={2} maxLength={100} placeholder="e.g. Main Meeting Room" />
      </label>
      <label className="label">Location <span className="font-normal text-slate-400">(optional)</span>
        <input className="input" name="location" maxLength={160} placeholder="e.g. Level 2" />
      </label>
      <label className="label">Capacity
        <input className="input" type="number" name="capacity" min={1} max={500} defaultValue={10} required />
      </label>
      {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      {state.ok && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{state.message}</p>}
      <button disabled={pending} className="btn btn-primary w-full"><Plus size={16} />{pending ? "Creating…" : "Create room"}</button>
    </form>
  );
}
