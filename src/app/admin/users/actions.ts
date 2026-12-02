"use server";
import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/departments";
import { ROLES } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendAccountEmail } from "@/lib/mailer";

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
  if (!department || !validDept(department)) return { error: "Please choose a department." };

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

const mail = await sendAccountEmail({ to: email, name: fullName, password });
if (!mail.ok) {
  return { ok: true, message: `Account created for ${fullName}, but the email could not be sent (${mail.error}). Give them the details yourself: ${email} / ${password}` };
}
return { ok: true, message: `Details sent to ${fullName} at ${email}.` };
}

/* ------------------------------------------------------------------ */
/* Actions of the users list (each returns a state shown in the page)  */
/* ------------------------------------------------------------------ */

const done = () => revalidatePath("/admin/users");

export async function editUser(_prev: CreateUserState, formData: FormData): Promise<CreateUserState> {
  const me = await adminViewer();
  if (!me) return { error: "Only administrators can edit users." };

  const id = String(formData.get("id") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const role = formData.get("role");
  const department = String(formData.get("department") ?? "");
  const isIT = formData.get("is_it_agent") === "on";

  if (!id) return { error: "User not found." };
  if (fullName.length < 2 || fullName.length > 100) return { error: "Please enter the person's full name." };
  if (!isRole(role)) return { error: "Please choose a role." };
  if (!validDept(department)) return { error: "Unknown department." };
  if (id === me.id && role !== "admin") return { error: "You cannot remove your own administrator role." }; // avoid locking out the last admin

  const { error } = await createAdminClient().from("profiles").update({ full_name: fullName, role, department: department || null, is_it_agent: isIT }).eq("id", id);
  if (error) return { error: error.message };

  done();
  return { ok: true, message: `${fullName} has been updated.` };
}

export async function resetPassword(_prev: CreateUserState, formData: FormData): Promise<CreateUserState> {
  if (!(await adminViewer())) return { error: "Only administrators can reset passwords." };

  const id = String(formData.get("id") ?? "");
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!id) return { error: "User not found." };
  if (password.length < 8) return { error: "The password must be at least 8 characters." };

  const { error } = await createAdminClient().auth.admin.updateUserById(id, { password });
  if (error) return { error: error.message };

  return { ok: true, message: `Password reset. Give the person this email and password: ${email} / ${password}` };
}

/** Deactivate instead of delete, so the person's tickets and bookings are kept. */
export async function toggleUserActive(_prev: CreateUserState, formData: FormData): Promise<CreateUserState> {
  const me = await adminViewer();
  if (!me) return { error: "Only administrators can do this." };

  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "1";
  if (!id) return { error: "User not found." };
  if (id === me.id && !active) return { error: "You cannot deactivate your own account." };

  const { error } = await createAdminClient().auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  if (error) return { error: error.message };

  done();
  return { ok: true, message: active ? "Account reactivated." : "Account deactivated. The person can no longer sign in." };
}

export async function deleteUser(_prev: CreateUserState, formData: FormData): Promise<CreateUserState> {
  const me = await adminViewer();
  if (!me) return { error: "Only administrators can delete users." };

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "User not found." };
  if (id === me.id) return { error: "You cannot delete your own account." };

  const { error } = await createAdminClient().auth.admin.deleteUser(id);
  if (error) {
    // Tickets, bookings or photos linked to the account can block a permanent delete.
    return { error: `The account could not be deleted (${error.message}). If it still has tickets or bookings, deactivate it instead.` };
  }

  done();
  return { ok: true, message: "Account deleted." };
}
