export type Share = {
  name: string;
  email: string;
  password: string;
  phone: string | null; // international format, e.g. +23057123456
  reset: boolean;
};

/** Returns the number as +<digits> (international), or null if it is not usable. */
export function normalizePhone(input: string): string | null {
  let s = input.trim().replace(/[\s().-]/g, "");
  if (s.startsWith("00")) s = "+" + s.slice(2);
  if (!/^\+?\d+$/.test(s)) return null;
  const hasPlus = s.startsWith("+");
  const digits = s.replace(/\D/g, "");
  if (hasPlus) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (digits.startsWith("0")) return null;
  if (digits.length === 8 && digits.startsWith("5")) return `+230${digits}`; // Mauritius mobile
  if (digits.length >= 10 && digits.length <= 15) return `+${digits}`;
  return null;
}

export const PHONE_HELP = "Enter the mobile number with its country code, for example +230 5xxx xxxx.";

export function buildWelcomeMessage(s: Share, siteUrl: string): string {
  const first = s.name.trim().split(/\s+/)[0] || s.name;
  const login = `${siteUrl.replace(/\/$/, "")}/admin/login`;
  const intro = s.reset
    ? `Hello ${first} 👋\nYour TCL team portal password has been reset. 🔑`
    : `Hello ${first} 👋\nWelcome to the TCL team portal! 🎉 Your account is ready.`;
  return `${intro}\n\nHere are your login details:\n🌐 ${login}\n📧 Email: ${s.email}\n🔑 Temporary password: ${s.password}\n\nWhen you sign in, you will be asked to choose your own password. Please keep these details private. 🔒`;
}

export function whatsappUrl(phone: string, message: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}
