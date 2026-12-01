export const OPEN_TIME = "09:00";
export const CLOSE_TIME = "20:00";
export const MIN_MINUTES = 15;
export const MAX_MINUTES = 8 * 60;
export const STEP_MINUTES = 15;

/** The room is bookable Monday to Friday only. */
export const isWeekend = (date: string): boolean => new Date(`${date}T12:00:00Z`).getUTCDay() % 6 === 0;

const shift = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** The same day if it is a weekday, otherwise the following Monday. */
export const nextWeekday = (date: string): string => { let d = date; while (isWeekend(d)) d = shift(d, 1); return d; };
/** The previous weekday (Friday before a Monday). */
export const prevWeekday = (date: string): string => { let d = shift(date, -1); while (isWeekend(d)) d = shift(d, -1); return d; };
/** The weekday after `date`. */
export const followingWeekday = (date: string): string => { let d = shift(date, 1); while (isWeekend(d)) d = shift(d, 1); return d; };

export type Room = { id: string; name: string; location: string | null; capacity: number };
export type Booking = {
  id: string;
  room_id: string;
  title: string;
  department: string | null;
  attendees: number;
  notes: string | null;
  organizer_id: string;
  organizer_name: string;
  start_at: string;
  end_at: string;
  status: "confirmed" | "cancelled";
};
