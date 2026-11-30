export const CATEGORIES = {
  hardware: "Computer / hardware",
  software: "Software / application",
  network: "Network / internet",
  account: "Account & access",
  email: "Email",
  telephony: "Telephony / headset",
  printer: "Printer / scanner",
  other: "Other",
} as const;

export const PRIORITIES = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
} as const;

export const STATUSES = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting for requester",
  resolved: "Resolved",
  closed: "Closed",
} as const;

export type Category = keyof typeof CATEGORIES;
export type Priority = keyof typeof PRIORITIES;
export type Status = keyof typeof STATUSES;

export type Ticket = {
  id: string;
  number: number;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  status: Status;
  department: string;
  requester_id: string;
  requester_name: string;
  requester_email: string | null;
  assigned_to: string | null;
  assigned_name: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};

export type TicketComment = {
  id: string;
  ticket_id: string;
  author_id: string;
  author_name: string;
  is_staff: boolean;
  is_internal: boolean;
  body: string;
  created_at: string;
};

export const ticketRef = (n: number) => `IT-${String(n).padStart(4, "0")}`;
export const isOpenStatus = (s: Status) => s !== "resolved" && s !== "closed";
export const isKey = <T extends object>(obj: T, k: unknown): k is keyof T =>
  typeof k === "string" && Object.prototype.hasOwnProperty.call(obj, k);
