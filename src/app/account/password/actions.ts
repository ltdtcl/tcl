"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type ChangePasswordState = { error?: string };

export async function changePassword(_prev: ChangePasswordState, formData: FormData): Promise<ChangePasswordState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < 8) return { error: "The password must be at least 8 characters." };
  if (password !== confirm) return { error: "The two passwords do not match." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  // Supabase refuses a password identical to the current (temporary) one.
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };

  // Lift the requirement (server-side only: the person cannot do this themselves).
  const { error: flagError } = await createAdminClient().auth.admin.updateUserById(user.id, {
    app_metadata: { must_change_password: false },
  });
  if (flagError) return { error: flagError.message };

  redirect("/portal");
}
