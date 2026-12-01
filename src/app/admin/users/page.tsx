import Link from "next/link";
import { ArrowLeft, UserCheck, UserX } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";
import { CreateUserForm } from "@/components/create-user-form";
import { DEPARTMENTS } from "@/lib/departments";
import { ROLES, ROLE_ACCESS, normalizeRole } from "@/lib/roles";
import { createAdminClient, hasServiceKey } from "@/lib/supabase/admin";
import { fmtDateTime } from "@/lib/time";
import { setUserActive, updateUser } from "./actions";

export const metadata = { title: "Manage users | TCL" };

const NOTICES: Record<string, [ok: boolean, text: string]> = {
  saved: [true, "Changes saved."],
  "saved-password": [true, "Changes saved and password updated."],
  deactivated: [true, "Account deactivated. The person can no longer sign in."],
  reactivated: [true, "Account reactivated."],
  invalid: [false, "Some fields are invalid."],
  "short-password": [false, "The password must be at least 8 characters."],
  "self-demote": [false, "You cannot remove your own administrator role."],
  "self-deactivate": [false, "You cannot deactivate your own account."],
  error: [false, "Something went wrong. Please try again."],
};

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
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
    admin.from("profiles").select("id,full_name,role,department,is_it_agent"),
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
      isIT: Boolean(p?.is_it_agent),
      lastSignIn: u.last_sign_in_at ?? null,
      disabled: Boolean(u.banned_until && new Date(u.banned_until) > new Date()),
    };
  }).sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));

  const notice = r ? NOTICES[r] : undefined;

  return <main className="min-h-screen bg-[#F5F8FC] py-12">
    <div className="container">
      <Link href="/portal" className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft size={14} />Team portal</Link>
      <h1 className="mt-4 text-3xl font-bold sm:text-4xl md:text-5xl">Users</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Create accounts and choose what each person can access.</p>

      {notice && <p role="status" className={`mt-6 rounded-xl p-4 text-sm ${notice[0] ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{notice[1]}</p>}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <CreateUserForm />
        <dl className="card grid gap-3 p-6 text-sm">
          <h2 className="text-base font-bold">What each role can do</h2>
          {Object.entries(ROLES).map(([k, v]) => <div key={k}><dt className="font-semibold">{v}</dt><dd className="text-slate-500">{ROLE_ACCESS[k as keyof typeof ROLES]}</dd></div>)}
        </dl>
      </div>

      <h2 className="mb-4 mt-12 text-2xl font-bold">All accounts ({users.length})</h2>
      <div className="grid gap-3">
        {users.map((u) => <div key={u.id} className={`card p-5 ${u.disabled ? "opacity-70" : ""}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 break-words text-sm"><strong>{u.name || "(no name)"}</strong> <span className="text-slate-500">· {u.email}</span></p>
            <p className="text-xs text-slate-400">{u.disabled && <span className="badge mr-2 bg-red-50 text-red-700">Deactivated</span>}{u.lastSignIn ? `Last sign-in ${fmtDateTime(u.lastSignIn)}` : "Never signed in"}</p>
          </div>

          <form action={updateUser} className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-5">
            <input type="hidden" name="id" value={u.id} />
            <label className="label">Name<input className="input" name="full_name" defaultValue={u.name} required minLength={2} /></label>
            <label className="label">Role
              <select className="input" name="role" defaultValue={u.role}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label className="label">Department
              <select className="input" name="department" defaultValue={u.department}>
                <option value="">—</option>
                {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </label>
            <label className="label">New password <span className="font-normal text-slate-400">(optional)</span><input className="input" name="new_password" autoComplete="new-password" placeholder="Leave empty to keep" /></label>
            <div className="flex flex-col justify-end gap-2">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_it_agent" defaultChecked={u.isIT} /> IT team</label>
              <button className="btn btn-dark btn-sm">Save</button>
            </div>
          </form>

          {u.id !== viewer.id && <form action={setUserActive} className="mt-3">
            <input type="hidden" name="id" value={u.id} />
            <input type="hidden" name="active" value={u.disabled ? "1" : "0"} />
            <button className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-ink">
              {u.disabled ? <><UserCheck size={14} />Reactivate account</> : <><UserX size={14} />Deactivate account</>}
            </button>
          </form>}
        </div>)}
      </div>
    </div>
  </main>;
}
