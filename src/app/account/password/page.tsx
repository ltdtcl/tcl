import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ChangePasswordForm } from "./form";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login?next=%2Fportal");

  return (
    <main className="min-h-[75vh] bg-mist py-20">
      <div className="container max-w-md">
        <div className="card !rounded-[36px] p-8 shadow-xl">
          <p className="eyebrow">TCL team portal</p>
          <h1 className="mt-3 text-3xl font-black">Choose your password</h1>
          <p className="mt-2 text-sm text-slate-500">
            For your security, you must replace the temporary password you were given before continuing.
          </p>
          <ChangePasswordForm />
        </div>
      </div>
    </main>
  );
}
