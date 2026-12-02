"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { UserPlus, Wand2 } from "lucide-react";
import { createUser, type CreateUserState } from "@/app/admin/users/actions";
import { DEPARTMENTS } from "@/lib/departments";
import { ROLES } from "@/lib/roles";
import { ShareCredentials } from "@/components/share-credentials";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
function generatePassword() {
  const bytes = crypto.getRandomValues(new Uint32Array(14));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export function CreateUserForm() {
  const [state, action, pending] = useActionState<CreateUserState, FormData>(createUser, {});
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<keyof typeof ROLES | "">("");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) { formRef.current?.reset(); setPassword(""); setRole(""); }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="card grid gap-4 p-6">
      <h2 className="text-xl font-bold">Create a user</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="label">Full name<input className="input" name="full_name" required minLength={2} maxLength={100} /></label>
        <label className="label">Email<input className="input" type="email" name="email" required autoComplete="off" /></label>
        <label className="label">WhatsApp number<input className="input" type="tel" name="phone" required placeholder="+230 5xxx xxxx" autoComplete="off" /></label>
        <label className="label">Role
          <select className="input" name="role" value={role} required onChange={(e) => setRole(e.target.value as keyof typeof ROLES)}>
            <option value="" disabled>Select a role</option>
            {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="label">Department
          <select className="input" name="department" defaultValue="" required>
            <option value="" disabled>Select a department</option>
            {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
      </div>
      <label className="label">Temporary password
        <div className="flex gap-2">
          <input className="input" name="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          <button type="button" onClick={() => setPassword(generatePassword())} className="btn btn-outline btn-sm shrink-0"><Wand2 size={14} />Generate</button>
        </div>
      </label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_it_agent" /> Member of the IT team (can handle tickets)</label>

      {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      {state.ok && state.share && <ShareCredentials share={state.share} />}
      <button disabled={pending} className="btn btn-primary justify-self-start"><UserPlus size={16} />{pending ? "Creating…" : "Create account"}</button>
    </form>
  );
}
