"use client";
import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { buildWelcomeMessage, whatsappUrl, type Share } from "@/lib/welcome";

export function ShareCredentials({ share }: { share: Share }) {
  const [copied, setCopied] = useState(false);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const message = buildWelcomeMessage(share, origin);
  const wa = share.phone ? whatsappUrl(share.phone, message) : null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* the text below is selectable, the person can copy it by hand */
    }
  }

  return (
    <div className="grid gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900">
      <p className="font-semibold">
        {share.reset ? "Password reset." : "Account created."} Send these details to {share.name}:
      </p>
      <textarea readOnly rows={10} value={message} onFocus={(e) => e.currentTarget.select()} aria-label="Welcome message" className="input !h-auto w-full resize-none text-xs" />
      <div className="flex flex-wrap gap-2">
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
            <MessageCircle size={14} />Send by WhatsApp
          </a>
        )}
        <button type="button" onClick={copy} className="btn btn-outline btn-sm">
          {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy message"}
        </button>
      </div>
      {!wa && <p className="text-xs">No phone number is saved for this user. Copy the message, or add a number with the Edit button first.</p>}
    </div>
  );
}
