import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";
import { CreateUserForm } from "@/components/create-user-form";
import { UsersTable } from "@/components/users-table";
import { ROLES, ROLE_ACCESS, normalizeRole } from "@/lib/roles";
import { createAdminClient, hasServiceKey } from "@/lib/supabase/admin";
import { fmtDateTime } from "@/lib/time";

export const metadata = { title: "Manage users | TCL" };

export default async function UsersPage() {
  const { viewer } = await requireViewer("/admin/users");
  if (!viewer.isAdmin) return <Restricted what="user management" />;

  if (!hasServiceKey()) {
    return <main className="container min-h-[60vh] py-20">
      <h1 className="text-3xl font-bold">Almost there</h1>
      <p className="mt-3 max-w-xl text-slate-600">Add the <code>SUPABASE_SERVICE_ROLE_KEY</code> environment variable (server only, Supabase → Project Settings → API) to create and manage accounts, then restart or redeploy the site.</p>
    </main>;
  }

  const admin = createAdminClient();
  const [{ data: authData }, { data: profiles }] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from("profiles").select("id,full_name,role,department,phone,is_it_agent"),
  ]);
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
  const users = (authData?.users ?? []).map((u) => {
    const p = byId.get(u.id);
    return {
      id: u.id,
      email: u.email ?? "",
      name: p?.full_name ?? "",
      role: normalizeRole(p?.role),
      department: p?.department ?? "",
      phone: p?.phone ?? "",
      isIT: Boolean(p?.is_it_agent),
      lastSignIn: u.last_sign_in_at ? fmtDateTime(u.last_sign_in_at) : null,
      disabled: Boolean(u.banned_until && new Date(u.banned_until) > new Date()),
    };
  }).sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));

  return <main className="min-h-screen bg-mist py-12">
    <div className="container">
      <Link href="/portal" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft size={14} />Team portal</Link>
      <h1 className="mt-4 text-3xl font-bold sm:text-4xl md:text-5xl">Users</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Create accounts and choose what each person can access.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <CreateUserForm />
        <dl className="card grid gap-3 p-6 text-sm">
          <h2 className="text-base font-bold">What each role can do</h2>
          {Object.entries(ROLES).map(([k, v]) => <div key={k}><dt className="font-semibold">{v}</dt><dd className="text-slate-500">{ROLE_ACCESS[k as keyof typeof ROLES]}</dd></div>)}
        </dl>
      </div>

      <UsersTable users={users} meId={viewer.id} />
    </div>
  </main>;
}
