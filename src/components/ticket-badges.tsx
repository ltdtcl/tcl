import { PRIORITIES, STATUSES, type Priority, type Status } from "@/lib/tickets";

const statusStyle: Record<Status, string> = {
  open: "bg-blue-50 text-blue-700",
  in_progress: "bg-amber-50 text-amber-700",
  waiting: "bg-violet-50 text-violet-700",
  resolved: "bg-emerald-50 text-emerald-700",
  closed: "bg-slate-100 text-slate-600",
};
const priorityStyle: Record<Priority, string> = {
  low: "bg-slate-100 text-slate-600",
  normal: "bg-sky text-brand",
  high: "bg-orange-50 text-orange-700",
  urgent: "bg-red-50 text-red-700",
};

export const StatusBadge = ({ status }: { status: Status }) => <span className={`badge ${statusStyle[status]}`}>{STATUSES[status]}</span>;
export const PriorityBadge = ({ priority }: { priority: Priority }) => <span className={`badge ${priorityStyle[priority]}`}>{PRIORITIES[priority]}</span>;
