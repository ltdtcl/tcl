import "server-only";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function sendAccountEmail(opts: { to: string; name: string; password: string }): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.BREVO_API_KEY;
  const fromEmail = process.env.MAIL_FROM_EMAIL;
  const fromName = process.env.MAIL_FROM_NAME || "TCL";
  if (!key || !fromEmail) return { ok: false, error: "Email is not configured." };

  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const loginUrl = `${base}/admin/login`;
  const firstName = esc(opts.name.trim().split(" ")[0] || opts.name);

  const html = `
  <div style="background:#f3f5ff;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#14172e">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:24px;overflow:hidden">
      <tr>
        <td style="background:linear-gradient(135deg,#2F5BFF,#7A3DFF);padding:32px 28px;text-align:center;color:#ffffff">
          <div style="font-size:44px;line-height:1">🎉</div>
          <h1 style="margin:12px 0 4px;font-size:26px">Welcome to TCL, ${firstName}!</h1>
          <p style="margin:0;font-size:15px;opacity:.95">Your team portal account is ready 🚀</p>
        </td>
      </tr>
      <tr>
        <td style="padding:28px">
          <p style="margin:0 0 16px;font-size:16px;line-height:1.6">
            Hi ${firstName} 👋<br>
            We're so happy to have you on board! Here are your details to sign in:
          </p>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f5ff;border-radius:16px">
            <tr><td style="padding:18px 20px;font-size:15px;line-height:1.9">
              📧 <b>Email:</b> ${esc(opts.to)}<br>
              🔑 <b>Temporary password:</b>
              <span style="background:#ffffff;border:1px dashed #2F5BFF;border-radius:8px;padding:2px 8px;font-family:Consolas,Menlo,monospace;font-size:15px">${esc(opts.password)}</span>
            </td></tr>
          </table>

          <p style="text-align:center;margin:26px 0">
            <a href="${loginUrl}" style="background:#2F5BFF;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 28px;border-radius:999px;display:inline-block">👉 Sign in to the portal</a>
          </p>

          <p style="margin:0 0 10px;font-size:15px;line-height:1.6">
            ✨ <b>Good to know:</b> the first time you sign in, you'll be asked to choose your own password. Pick one that only you know!
          </p>
          <p style="margin:0;font-size:14px;line-height:1.6;color:#5b6180">
            🔒 Please keep this email private and don't share your password with anyone.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:18px 28px 26px;text-align:center;font-size:13px;color:#8087a8;border-top:1px solid #eceefa">
          Need help? Just reach out to your manager or the IT team 💙<br>
          <b>Tropical Consulting Ltd</b> · Customer support, 24/7 🌴
        </td>
      </tr>
    </table>
  </div>`;

  const text = `Welcome to TCL, ${opts.name}!

Your team portal account is ready.

Sign in: ${loginUrl}
Email: ${opts.to}
Temporary password: ${opts.password}

The first time you sign in, you'll be asked to choose your own password.
Please keep this email private.

Tropical Consulting Ltd`;

  try {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: fromName, email: fromEmail },
      to: [{ email: opts.to, name: opts.name }],
      subject: "🎉 Welcome to TCL, your account is ready!",
      htmlContent: html,
      textContent: text,
    }),
  });
  if (!res.ok) return { ok: false, error: `Email service error (${res.status}).` };
  return { ok: true };
} catch {
  return { ok: false, error: "Could not reach the email service." };
}
}
