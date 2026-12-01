import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { canBook, canManageCareers, canManageRooms, canShare, normalizeRole, type Role } from "@/lib/roles";

export type Viewer = {
  id: string;
  email: string;
  name: string;
  department: string | null;
  role: Role;
  isAdmin: boolean;
  canBook: boolean;
  /** Admin or HR: can add, edit and delete meeting rooms. */
  canManageRooms: boolean;
  /** Admin or HR: can add, edit and delete job openings. */
  canManageCareers: boolean;
  canShare: boolean;
  /** IT agent or admin: can manage every ticket. */
  isIT: boolean;
};

type Client = Awaited<ReturnType<typeof createClient>>;

/** Returns the signed-in user and their profile, or null when signed out. */
export async function getViewer(): Promise<{ viewer: Viewer; supabase: Client } | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name,role,department,is_it_agent")
    .eq("id", user.id)
    .maybeSingle();

  const email = user.email ?? "";
  const role = normalizeRole(profile?.role);
  const isAdmin = role === "admin";
  return {
    supabase,
    viewer: {
      id: user.id,
      email,
      name: profile?.full_name?.trim() || email.split("@")[0] || "Team member",
      department: profile?.department ?? null,
      role,
      isAdmin,
      canBook: canBook(role),
      canManageRooms: canManageRooms(role),
      canManageCareers: canManageCareers(role),
      canShare: canShare(role),
      isIT: isAdmin || Boolean(profile?.is_it_agent),
    },
  };
}

/** For pages: redirects to the login page (and back afterwards) when signed out. */
export async function requireViewer(nextPath: string) {
  const session = await getViewer();
  if (!session) redirect(`/admin/login?next=${encodeURIComponent(nextPath)}`);
  return session;
}
