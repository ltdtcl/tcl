"use client";
import { useActionState } from "react";
import { changePassword, type ChangePasswordState } from "./actions";

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<ChangePasswordState, FormData>(changePassword, {});
  return (
    <form action={action} className="mt-8 grid gap-4">
      <label className="label">New password
        <input className="input" type="password" name="password" required minLength={8} autoComplete="new-password" autoFocus />
      </label>
      <label className="label">Confirm new password
        <input className="input" type="password" name="confirm" required minLength={8} autoComplete="new-password" />
      </label>
      {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="btn btn-primary w-full">{pending ? "Saving…" : "Save and continue"}</button>
    </form>
  );
}
