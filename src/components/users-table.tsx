"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { KeyRound, Pencil, Search, Trash2, UserCheck, UserX, Wand2 } from "lucide-react";
import { Modal } from "@/components/modal";
import { ShareCredentials } from "@/components/share-credentials";
import { DEPARTMENTS } from "@/lib/departments";
import { ROLES, type Role } from "@/lib/roles";
import { deleteUser, editUser, resetPassword, toggleUserActive, type CreateUserState } from "@/app/admin/users/actions";

export type UserRow = {
  id: string;
  email: string;
  name: string;
  role: Role;
  department: string;
  phone: string;
  isIT: boolean;
  lastSignIn: string | null; // already formatted on the server
  disabled: boolean;
};

type Notify = (text: string, ok: boolean) => void;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
const generatePassword = () => Array.from(crypto.getRandomValues(new Uint32Array(14)), (b) => ALPHABET[b % ALPHABET.length]).join("");

const roleStyle: Record<Role, string> = {
  admin: "bg-brand text-white",
  hr: "bg-emerald-50 text-emerald-700",
  manager: "bg-amber-50 text-amber-700",
  au_cs: "bg-sky-50 text-sky-700",
  eu_cs: "bg-indigo-50 text-indigo-700",
  tl: "bg-violet-50 text-violet-700",
  vip: "bg-pink-50 text-pink-700",
  finance: "bg-slate-100 text-slate-600",
};

/** Runs a row action and reports its result to the table (toast), even if the row disappears afterwards. */
function useReported(action: (prev: CreateUserState, fd: FormData) => Promise<CreateUserState>, notify: Notify) {
  const n = useRef(notify);
  n.current = notify;
  return useActionState<CreateUserState, FormData>(async (prev, fd) => {
    const r = await action(prev, fd);
    if (r.ok) n.current(r.message ?? "Done.", true);
    else if (r.error) n.current(r.error, false);
    return r;
  }, {});
}

/** Icon-only on large screens (label shown in a tooltip on hover/focus); icon + label on phones, where there is no hover. */
const ICON_BTN = "btn btn-outline btn-sm group relative lg:!h-10 lg:!w-10 lg:!min-h-0 lg:!p-0";
function Tip({ children }: { children: string }) {
  return <>
    <span className="lg:sr-only">{children}</span>
    <span role="tooltip" aria-hidden="true" className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 lg:block">{children}</span>
  </>;
}

function ToggleActive({ u, isMe, notify }: { u: UserRow; isMe: boolean; notify: Notify }) {
  const [, action, pending] = useReported(toggleUserActive, notify);
  if (isMe) return null;
  return <form action={action}>
    <input type="hidden" name="id" value={u.id} />
    <input type="hidden" name="active" value={u.disabled ? "1" : "0"} />
    <button disabled={pending} onClick={(e) => { if (!u.disabled && !window.confirm(`Deactivate ${u.name || u.email}? They will no longer be able to sign in.`)) e.preventDefault(); }}
      aria-label={u.disabled ? "Reactivate" : "Deactivate"} className={ICON_BTN}>
      {u.disabled ? <UserCheck size={16} /> : <UserX size={16} />}<Tip>{u.disabled ? "Reactivate" : "Deactivate"}</Tip>
    </button>
  </form>;
}

function DeleteUser({ u, isMe, notify }: { u: UserRow; isMe: boolean; notify: Notify }) {
  const [, action, pending] = useReported(deleteUser, notify);
  if (isMe) return null;
  return <form action={action}>
    <input type="hidden" name="id" value={u.id} />
    <button disabled={pending} onClick={(e) => { if (!window.confirm(`Delete the account of ${u.name || u.email} permanently? This cannot be undone.`)) e.preventDefault(); }}
      aria-label="Delete" className={`${ICON_BTN} !border-red-200 !text-red-700`}><Trash2 size={16} /><Tip>{pending ? "Deleting…" : "Delete"}</Tip></button>
  </form>;
}

function EditForm({ u, isMe, onDone }: { u: UserRow; isMe: boolean; onDone: (message: string) => void }) {
  const [state, action, pending] = useActionState<CreateUserState, FormData>(editUser, {});
  const cb = useRef(onDone);
  cb.current = onDone;
  useEffect(() => { if (state.ok) cb.current(state.message ?? "Saved."); }, [state]);
  return <form action={action} className="grid gap-4">
    <div>
      <h2 className="pr-10 text-2xl font-bold">Edit user</h2>
      <p className="mt-1 break-all text-sm text-slate-500">{u.email}</p>
    </div>
    <input type="hidden" name="id" value={u.id} />
    <label className="label">Full name<input className="input" name="full_name" defaultValue={u.name} required minLength={2} maxLength={100} autoFocus /></label>
    <label className="label">WhatsApp number<input className="input" type="tel" name="phone" defaultValue={u.phone} placeholder="+230 5xxx xxxx" autoComplete="off" /></label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="label">Role
        <select className="input" name="role" defaultValue={u.role}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k} disabled={isMe && k !== "admin"}>{v}</option>)}</select>
      </label>
      <label className="label">Department
        <select className="input" name="department" defaultValue={u.department}>
          <option value="">—</option>
          {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </label>
    </div>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_it_agent" defaultChecked={u.isIT} /> Member of the IT team (can handle tickets)</label>
    {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
    <button disabled={pending} className="btn btn-primary w-full">{pending ? "Saving…" : "Save changes"}</button>
  </form>;
}

function ResetForm({ u, onClose }: { u: UserRow; onClose: () => void }) {
  const [state, action, pending] = useActionState<CreateUserState, FormData>(resetPassword, {});
  const [password, setPassword] = useState("");
  return <form action={action} className="grid gap-4">
    <div>
      <h2 className="pr-10 text-2xl font-bold">Reset password</h2>
      <p className="mt-1 break-all text-sm text-slate-500">{u.name || u.email} · {u.email}</p>
    </div>
    <input type="hidden" name="id" value={u.id} />
    <input type="hidden" name="email" value={u.email} />
    {!state.ok && <label className="label">New password
      <div className="flex gap-2">
        <input className="input" name="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus />
        <button type="button" onClick={() => setPassword(generatePassword())} className="btn btn-outline btn-sm shrink-0"><Wand2 size={14} />Generate</button>
      </div>
      <span className="text-xs font-normal text-slate-500">At least 8 characters. You will then be able to send it by WhatsApp. They must choose their own password when they sign in.</span>
    </label>}
    {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
    {state.ok && state.share && <ShareCredentials share={state.share} />}
    {state.ok
      ? <button type="button" onClick={onClose} className="btn btn-primary w-full">Close</button>
      : <button disabled={pending} className="btn btn-primary w-full"><KeyRound size={16} />{pending ? "Saving…" : "Reset password"}</button>}
  </form>;
}

export function UsersTable({ users, meId }: { users: UserRow[]; meId: string }) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [resetting, setResetting] = useState<UserRow | null>(null);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify: Notify = (text, ok) => {
    setToast({ text, ok });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 6000);
  };

  const q = query.trim().toLowerCase();
  const shown = q ? users.filter((u) => `${u.name} ${u.email} ${u.department}`.toLowerCase().includes(q)) : users;
  const grid = "lg:grid lg:grid-cols-[minmax(0,2.2fr)_150px_minmax(0,1.2fr)_minmax(0,1.2fr)_184px] lg:items-center lg:gap-4";

  return <section aria-label="All accounts">
    <div className="mb-4 mt-12 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-bold">All accounts ({users.length})</h2>
      <label className="relative block w-full sm:w-72">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input className="input !pl-10" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, department" aria-label="Search users" />
      </label>
    </div>

    {toast && <p role={toast.ok ? "status" : "alert"} className={`mb-4 select-text break-words rounded-xl p-4 text-sm ${toast.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{toast.text}</p>}

    <div className="card overflow-hidden">
      <div className={`hidden border-b border-line bg-mist px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${grid}`}>
        <span>User</span><span>Role</span><span>Department</span><span>Last sign-in</span><span>Actions</span>
      </div>

      {shown.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No user matches “{query}”.</p>}

      <ul className="divide-y divide-line">
        {shown.map((u) => {
          const isMe = u.id === meId;
          return <li key={u.id} className={`grid gap-3 p-4 sm:p-5 ${grid} ${u.disabled ? "bg-slate-50 opacity-80" : ""}`}>
            <div className="min-w-0">
              <p className="break-words font-semibold">{u.name || "(no name)"} {isMe && <span className="badge ml-1 bg-sky text-brand">You</span>}{u.disabled && <span className="badge ml-1 bg-red-50 text-red-700">Deactivated</span>}</p>
              <p className="break-all text-sm text-slate-500">{u.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`badge ${roleStyle[u.role]}`}>{ROLES[u.role]}</span>
              {u.isIT && <span className="badge bg-violet-50 text-violet-700">IT</span>}
            </div>
            <p className="text-sm text-slate-600"><span className="text-xs font-semibold uppercase tracking-wide text-slate-400 lg:hidden">Department · </span>{u.department || "—"}</p>
            <p className="text-sm text-slate-500"><span className="text-xs font-semibold uppercase tracking-wide text-slate-400 lg:hidden">Last sign-in · </span>{u.lastSignIn ?? "Never"}</p>
            <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:justify-start">
              <button type="button" onClick={() => setEditing(u)} aria-label="Edit" className={ICON_BTN}><Pencil size={16} /><Tip>Edit</Tip></button>
              <button type="button" onClick={() => setResetting(u)} aria-label="Reset password" className={ICON_BTN}><KeyRound size={16} /><Tip>Reset password</Tip></button>
              <ToggleActive u={u} isMe={isMe} notify={notify} />
              <DeleteUser u={u} isMe={isMe} notify={notify} />
            </div>
          </li>;
        })}
      </ul>
    </div>

    {editing && <Modal label="Edit user" onClose={() => setEditing(null)}>
      <EditForm key={editing.id} u={editing} isMe={editing.id === meId} onDone={(m) => { setEditing(null); notify(m, true); }} />
    </Modal>}
    {resetting && <Modal label="Reset password" onClose={() => setResetting(null)}>
      <ResetForm key={resetting.id} u={resetting} onClose={() => setResetting(null)} />
    </Modal>}
  </section>;
}
