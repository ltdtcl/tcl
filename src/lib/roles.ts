export const ROLES = {
  admin: "Administrator",
  hr: "HR",
  manager: "Manager",
  au_cs: "AU CS",
  eu_cs: "EU CS",
  TL: "Team Leader",
  vip: "Vip Host",
  Finance: "Finanace",
} as const;

export type Role = keyof typeof ROLES;

export const ROLE_ACCESS: Record<Role, string> = {
  admin: "Everything, plus creating and managing users",
  hr: "Book the meeting room, contact IT, share photos, manage job openings",
  manager: "Book the meeting room, contact IT",
  user: "Contact IT",
  au_cs: "Contact IT",
  eu_cs: "Contact IT",
  TL: "Contact IT",
  vip: "Contact IT",
  Finance: "Contact IT",
};

export const normalizeRole = (r: unknown): Role =>
  typeof r === "string" && Object.hasOwn(ROLES, r) ? (r as Role) : "user";

export const canBook = (r: Role) => r === "admin" || r === "hr" || r === "manager";
export const canShare = (r: Role) => r === "admin" || r === "hr";
export const canManageRooms = (r: Role) => r === "admin" || r === "hr";
export const canManageCareers = (r: Role) => r === "admin" || r === "hr";
