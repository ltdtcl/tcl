"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/departments";
import { ROLES } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";

export type CreateUserState = { ok?: boolean; error?: string; message?: string };

/** Only an admin may use the service-role client. */
async function adminViewer() {
  const session = await getViewer();
  return session?.viewer.isAdmin ? session.viewer : null;
}

const isRole = (r: unknown): r is keyof typeof ROLES => typeof r === "string" && Object.hasOwn(ROLES, r);
const validDept = (d: string) => d === "" || (DEPARTMENTS as readonly string[]).includes(d);

export async function createUser(_prev: CreateUserState, formData: FormData): Promise<CreateUserState> {
  if (!(await adminViewer())) return { error: "Only administrators can create users." };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const role = formData.get("role");
  const department = String(formData.get("department") ?? "");
  const isIT = formData.get("is_it_agent") === "on";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email address." };
  if (fullName.length < 2 || fullName.length > 100) return { error: "Please enter the person's full name." };
  if (password.length < 8) return { error: "The password must be at least 8 characters." };
  if (!isRole(role)) return { error: "Please choose a role." };
  if (!validDept(department)) return { error: "Unknown department." };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) return { error: error?.message ?? "Could not create the account." };

  // Upsert: a database trigger may already have created an empty profile.
  const { error: profileError } = await admin.from("profiles").upsert({
    id: data.user.id,
    full_name: fullName,
    role,
    department: department || null,
    is_it_agent: isIT,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id); // do not leave a half-created account
    return { error: `Could not save the profile: ${profileError.message}` };
  }

  revalidatePath("/admin/users");
  return { ok: true, message: `Account created for ${fullName}. Give them this email and password: ${email} / ${password}` };
}

export async function updateUser(formData: FormData) {
  const me = await adminViewer();
  if (!me) redirect("/portal");

  const id = String(formData.get("id") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const role = formData.get("role");
  const department = String(formData.get("department") ?? "");
  const isIT = formData.get("is_it_agent") === "on";
  const password = String(formData.get("new_password") ?? "");

  if (!id || fullName.length < 2 || !isRole(role) || !validDept(department)) redirect("/admin/users?r=invalid");
  if (id === me.id && role !== "admin") redirect("/admin/users?r=self-demote"); // avoid locking out the last admin
  if (password && password.length < 8) redirect("/admin/users?r=short-password");

  const admin = createAdminClient();
  const { error } = await admin.from("profiles").update({ full_name: fullName, role, department: department || null, is_it_agent: isIT }).eq("id", id);
  if (error) redirect("/admin/users?r=error");

  if (password) {
    const { error: pwError } = await admin.auth.admin.updateUserById(id, { password });
    if (pwError) redirect("/admin/users?r=error");
  }
  revalidatePath("/admin/users");
  redirect(`/admin/users?r=${password ? "saved-password" : "saved"}`);
}

/** Deactivate instead of delete, so the person's tickets and bookings are kept. */
export async function setUserActive(formData: FormData) {
  const me = await adminViewer();
  if (!me) redirect("/portal");
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "1";
  if (!id) redirect("/admin/users?r=invalid");
  if (id === me.id && !active) redirect("/admin/users?r=self-deactivate");

  const { error } = await createAdminClient().auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  if (error) redirect("/admin/users?r=error");
  revalidatePath("/admin/users");
  redirect(`/admin/users?r=${active ? "reactivated" : "deactivated"}`);
}
