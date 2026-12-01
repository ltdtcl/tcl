"use client";
import { useState } from "react";
import { Send } from "lucide-react";
import { CONTACT_SUBJECTS } from "@/lib/contact-rules";

const MESSAGE_MIN = 10;
const MESSAGE_MAX = 2000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Values = { name: string; email: string; phone: string; subject: string; message: string };

/** TODO: SENDING — connect this to the real delivery (server action, API route or email service). */
async function sendMessage(_values: Values): Promise<{ ok: boolean; error?: string }> {
  return { ok: false, error: "Sending is not connected yet." };
}

export function ContactForm({ defaultSubject, defaultMessage }: { defaultSubject?: string; defaultMessage?: string }) {
  const [values, setValues] = useState<Values>({ name: "", email: "", phone: "", subject: defaultSubject ?? CONTACT_SUBJECTS[0], message: defaultMessage ?? "" });
  const [honeypot, setHoneypot] = useState(""); // hidden field: real people leave it empty, bots fill it
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const set = (key: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const len = values.message.trim().length;

  function validate(): string {
    if (!values.name.trim()) return "Please enter your name.";
    if (!EMAIL_RE.test(values.email.trim())) return "Please enter a valid email address.";
    if (len < MESSAGE_MIN) return `Your message must be at least ${MESSAGE_MIN} characters.`;
    if (len > MESSAGE_MAX) return `Your message must be at most ${MESSAGE_MAX} characters.`;
    return "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (honeypot) return; // silently drop bot submissions
    const problem = validate();
    if (problem) return setError(problem);
    setSending(true); setError("");
    const result = await sendMessage({ ...values, name: values.name.trim(), email: values.email.trim(), message: values.message.trim() });
    setSending(false);
    if (!result.ok) return setError(result.error ?? "Something went wrong. Please try again.");
    setSent(true);
  }

  if (sent) return <div role="status" className="rounded-2xl bg-emerald-50 p-6 text-emerald-800">
    <p className="font-bold">Thank you, your message has been sent.</p>
    <p className="mt-1 text-sm">Our team will get back to you as soon as possible.</p>
  </div>;

  return <form onSubmit={submit} noValidate className="grid gap-4">
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="label">Full name *<input className="input" value={values.name} onChange={set("name")} autoComplete="name" maxLength={100} required /></label>
      <label className="label">Email *<input className="input" type="email" value={values.email} onChange={set("email")} autoComplete="email" maxLength={150} required /></label>
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="label">Phone (optional)<input className="input" type="tel" value={values.phone} onChange={set("phone")} autoComplete="tel" maxLength={30} /></label>
      <label className="label">Subject<select className="input" value={values.subject} onChange={set("subject")}>{CONTACT_SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></label>
    </div>
    <label className="label">Message *<textarea className="input" value={values.message} onChange={set("message")} maxLength={MESSAGE_MAX + 200} required /></label>
    <p className={`-mt-2 text-right text-xs font-semibold ${len >= MESSAGE_MIN && len <= MESSAGE_MAX ? "text-emerald-600" : "text-slate-400"}`}>{len}/{MESSAGE_MAX}</p>
    <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Website<input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} /></label></div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div><button disabled={sending} className="btn btn-primary"><Send size={16} />{sending ? "Sending…" : "Send message"}</button></div>
  </form>;
}
