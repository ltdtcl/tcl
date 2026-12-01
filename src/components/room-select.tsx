"use client";
import { useRouter } from "next/navigation";
import { DoorOpen } from "lucide-react";

type Option = { id: string; name: string; location: string | null; capacity: number };

/** Dropdown to pick which room to view/book. Only rendered when there are several rooms. */
export function RoomSelect(props: { rooms: Option[]; currentId: string; date: string; view?: string }) {
  const router = useRouter();
  const label = (r: Option) => `${r.name}${r.location ? ` · ${r.location}` : ""} (${r.capacity} seats)`;

  return (
    <label className="label mt-5 block max-w-sm">
      <span className="mb-1.5 flex items-center gap-1.5"><DoorOpen size={15} className="text-brand" />Choose a room</span>
      <select
        className="input"
        value={props.currentId}
        onChange={(e) => {
          const qs = `date=${props.date}&room=${e.target.value}${props.view ? `&view=${props.view}` : ""}`;
          router.push(`/rooms?${qs}`, { scroll: false });
        }}
      >
        {props.rooms.map((r) => <option key={r.id} value={r.id}>{label(r)}</option>)}
      </select>
    </label>
  );
}
