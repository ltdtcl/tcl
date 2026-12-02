"use server";
import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/departments";
import { ROLES } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizePhone, PHONE_HELP, type Share } from "@/lib/welcome";

export type CreateUserState = { ok?: boolean; error?: string; message?: string; share?: Share };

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
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  const isIT = formData.get("is_it_agent") === "on";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email address." };
  if (fullName.length < 2 || fullName.length > 100) return { error: "Please enter the person's full name." };
  if (password.length < 8) return { error: "The password must be at least 8 characters." };
  if (!isRole(role)) return { error: "Please choose a role." };
  if (!department || !validDept(department)) return { error: "Please choose a department." };
  if (!phone) return { error: PHONE_HELP };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
    app_metadata: { must_change_password: true },
  });
  if (error || !data.user) return { error: error?.message ?? "Could not create the account." };

  // Upsert: a database trigger may already have created an empty profile.
  const { error: profileError } = await admin.from("profiles").upsert({
    id: data.user.id,
    full_name: fullName,
    role,
    department: department || null,
    phone,
    is_it_agent: isIT,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id); // do not leave a half-created account
    return { error: `Could not save the profile: ${profileError.message}` };
  }

  revalidatePath("/admin/users");
  return { ok: true, message: `Account created for ${fullName}.`, share: { name: fullName, email, password, phone, reset: false } };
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
  const phoneRaw = String(formData.get("phone") ?? "").trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  const isIT = formData.get("is_it_agent") === "on";

  if (!id) return { error: "User not found." };
  if (phoneRaw && !phone) return { error: PHONE_HELP };
  if (fullName.length < 2 || fullName.length > 100) return { error: "Please enter the person's full name." };
  if (!isRole(role)) return { error: "Please choose a role." };
  if (!validDept(department)) return { error: "Unknown department." };
  if (id === me.id && role !== "admin") return { error: "You cannot remove your own administrator role." }; // avoid locking out the last admin

  const { error } = await createAdminClient().from("profiles").update({ full_name: fullName, role, department: department || null, phone, is_it_agent: isIT }).eq("id", id);
  if (error) return { error: error.message };

  done();
  return { ok: true, message: `${fullName} has been updated.` };
}

export async function resetPassword(_prev: CreateUserState, formData: FormData): Promise<CreateUserState> {
  const me = await adminViewer();
  if (!me) return { error: "Only administrators can reset passwords." };

  const id = String(formData.get("id") ?? "");
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!id) return { error: "User not found." };
  if (password.length < 8) return { error: "The password must be at least 8 characters." };

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("full_name,phone").eq("id", id).maybeSingle();

  const { error } = await admin.auth.admin.updateUserById(id, {
    password,
    // The person must pick their own password again (not for the admin resetting their own account).
    ...(id !== me.id && { app_metadata: { must_change_password: true } }),
  });
  if (error) return { error: error.message };

  return {
    ok: true,
    message: "Password reset.",
    share: { name: profile?.full_name || email, email, password, phone: profile?.phone ?? null, reset: true },
  };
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
