"use client";
import { useActionState, useEffect, useRef } from "react";
import { CalendarPlus, Save } from "lucide-react";
import { createBooking, updateBooking, type BookingState } from "@/app/rooms/actions";
import { DEPARTMENTS } from "@/lib/departments";
import { CLOSE_TIME, OPEN_TIME, STEP_MINUTES } from "@/lib/rooms";

export function RoomBookingForm(props: {
  roomId: string;
  roomName: string;
  capacity: number;
  defaultDate: string;
  minDate: string;
  defaultStart?: string;
  defaultEnd?: string;
  defaultDepartment: string | null;
  /** When set, the form edits this booking instead of creating a new one. */
  booking?: { id: string; title: string; department: string | null; attendees: number; notes: string | null };
  /** Called once the booking is saved (used by the popup to close itself). */
  onSuccess?: (message: string) => void;
}) {
  const [state, action, pending] = useActionState<BookingState, FormData>(props.booking ? updateBooking : createBooking, {});
  const editing = Boolean(props.booking);
  const formRef = useRef<HTMLFormElement>(null);
  const onSuccess = useRef(props.onSuccess);
  onSuccess.current = props.onSuccess;

  useEffect(() => {
    if (state.ok) {
      if (!editing) formRef.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[name=title],[name=notes]").forEach((el) => (el.value = ""));
      onSuccess.current?.(state.message ?? "Room booked.");
    }
  }, [state, editing]);

  return (
    <form ref={formRef} action={action} className="grid gap-4">
      <div>
        <h2 className="pr-10 text-2xl font-bold">{editing ? "Edit booking" : "Book the meeting room"}</h2>
        <p className="mt-1 text-sm text-slate-500">{props.roomName} · seats up to {props.capacity} · bookable {OPEN_TIME}–{CLOSE_TIME}.</p>
      </div>
      <input type="hidden" name="room_id" value={props.roomId} />
      {props.booking && <input type="hidden" name="id" value={props.booking.id} />}

      <label className="label">Meeting title
        <input className="input" name="title" required minLength={3} maxLength={120} defaultValue={props.booking?.title} placeholder="e.g. Weekly ops review" autoFocus />
      </label>

      <label className="label">Date
        <input className="input" type="date" name="date" required min={props.minDate} defaultValue={props.defaultDate} />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="label">From
          <input className="input" type="time" name="start" required min={OPEN_TIME} max={CLOSE_TIME} step={STEP_MINUTES * 60} defaultValue={props.defaultStart ?? OPEN_TIME} />
        </label>
        <label className="label">To
          <input className="input" type="time" name="end" required min={OPEN_TIME} max={CLOSE_TIME} step={STEP_MINUTES * 60} defaultValue={props.defaultEnd ?? "10:00"} />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="label">Department
          <select className="input" name="department" defaultValue={props.booking ? props.booking.department ?? "" : props.defaultDepartment ?? ""}>
            <option value="">—</option>
            {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label className="label">Attendees
          <input className="input" type="number" name="attendees" min={1} max={props.capacity} defaultValue={props.booking?.attendees ?? 2} required />
        </label>
      </div>

      <label className="label">Notes <span className="font-normal text-slate-400">(optional)</span>
        <textarea className="input !min-h-[80px]" name="notes" maxLength={1000} defaultValue={props.booking?.notes ?? ""} placeholder="Projector, video call, catering…" />
      </label>

      {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}

      <button disabled={pending} className="btn btn-primary w-full">
        {editing ? <Save size={16} /> : <CalendarPlus size={16} />}
        {editing ? (pending ? "Saving…" : "Save changes") : (pending ? "Booking…" : "Book the room")}
      </button>
    </form>
  );
}
