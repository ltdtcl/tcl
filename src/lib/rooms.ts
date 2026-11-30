export const OPEN_TIME = "07:00";
export const CLOSE_TIME = "21:00";
export const MIN_MINUTES = 15;
export const MAX_MINUTES = 8 * 60;
export const STEP_MINUTES = 15;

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
