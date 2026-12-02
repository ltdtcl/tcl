export const ROLES = {
  admin: "Administrator",
  hr: "HR",
  manager: "Manager",
  au_cs: "AU CS",
  eu_cs: "EU CS",
  tl: "Team Leader",
  vip: "Vip Host",
  finance: "Finance",
} as const;

export type Role = keyof typeof ROLES;

/** Rôle utilisé quand un compte n'a pas de rôle valide. */
export const DEFAULT_ROLE: Role = "au_cs";

export const ROLE_ACCESS: Record<Role, string> = {
  admin: "Everything, plus creating and managing users",
  hr: "Book the meeting room, contact IT, share photos, manage job openings",
  manager: "Book the meeting room, contact IT",
  au_cs: "Contact IT",
  eu_cs: "Contact IT",
  tl: "Contact IT",
  vip: "Contact IT",
  finance: "Contact IT",
};

export const normalizeRole = (r: unknown): Role =>
  typeof r === "string" && Object.hasOwn(ROLES, r) ? (r as Role) : DEFAULT_ROLE;

export const canBook = (r: Role) => r === "admin" || r === "hr" || r === "manager";
export const canShare = (r: Role) => r === "admin" || r === "hr";
export const canManageRooms = (r: Role) => r === "admin" || r === "hr";
export const canManageCareers = (r: Role) => r === "admin" || r === "hr";
