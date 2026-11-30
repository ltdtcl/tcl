"use client";
import { useActionState, useEffect, useRef } from "react";
import { CalendarPlus } from "lucide-react";
import { createBooking, type BookingState } from "@/app/rooms/actions";
import { DEPARTMENTS } from "@/lib/departments";
import { CLOSE_TIME, OPEN_TIME, STEP_MINUTES } from "@/lib/rooms";

export function RoomBookingForm(props: {
  roomId: string;
  roomName: string;
  capacity: number;
  defaultDate: string;
  minDate: string;
  defaultDepartment: string | null;
}) {
  const [state, action, pending] = useActionState<BookingState, FormData>(createBooking, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[name=title],[name=notes]").forEach((el) => (el.value = ""));
    }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="card grid gap-4 p-6">
      <div>
        <h2 className="text-xl font-bold">Book {props.roomName}</h2>
        <p className="mt-1 text-sm text-slate-500">Seats up to {props.capacity}. Bookable {OPEN_TIME}–{CLOSE_TIME}.</p>
      </div>
      <input type="hidden" name="room_id" value={props.roomId} />

      <label className="label">Meeting title
        <input className="input" name="title" required minLength={3} maxLength={120} placeholder="e.g. Weekly ops review" />
      </label>

      <label className="label">Date
        {/* key resets the field when the user clicks "Book" on another day */}
        <input key={props.defaultDate} className="input" type="date" name="date" required min={props.minDate} defaultValue={props.defaultDate} />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="label">From
          <input className="input" type="time" name="start" required min={OPEN_TIME} max={CLOSE_TIME} step={STEP_MINUTES * 60} defaultValue="09:00" />
        </label>
        <label className="label">To
          <input className="input" type="time" name="end" required min={OPEN_TIME} max={CLOSE_TIME} step={STEP_MINUTES * 60} defaultValue="10:00" />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="label">Department
          <select className="input" name="department" defaultValue={props.defaultDepartment ?? ""}>
            <option value="">—</option>
            {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label className="label">Attendees
          <input className="input" type="number" name="attendees" min={1} max={props.capacity} defaultValue={2} required />
        </label>
      </div>

      <label className="label">Notes <span className="font-normal text-slate-400">(optional)</span>
        <textarea className="input !min-h-[80px]" name="notes" maxLength={1000} placeholder="Projector, video call, catering…" />
      </label>

      {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      {state.ok && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{state.message}</p>}

      <button disabled={pending} className="btn btn-primary w-full"><CalendarPlus size={16} />{pending ? "Booking…" : "Book the room"}</button>
    </form>
  );
}
