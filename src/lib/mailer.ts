import "server-only";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function sendAccountEmail(opts: { to: string; name: string; password: string }): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) return { ok: false, error: "Email is not configured." };

  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const loginUrl = `${base}/admin/login`;

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;line-height:1.5;color:#14172e">
      <h2>Welcome to the TCL team portal</h2>
      <p>Hello ${esc(opts.name)},</p>
      <p>An account has been created for you. Here are your login details:</p>
      <p><b>Website:</b> <a href="${loginUrl}">${loginUrl}</a><br>
         <b>Email:</b> ${esc(opts.to)}<br>
         <b>Temporary password:</b> ${esc(opts.password)}</p>
      <p>When you sign in for the first time, you will be asked to choose your own password.</p>
      <p>Please do not share this email.</p>
    </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: opts.to, subject: "Your TCL team portal account", html }),
    });
    if (!res.ok) return { ok: false, error: `Email service error (${res.status}).` };
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach the email service." };
  }
}
