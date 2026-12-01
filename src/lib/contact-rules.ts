// Shared by the Contact page (server) and the contact form (client).
export const CONTACT_SUBJECTS = ["General enquiry", "Our services", "Careers", "Partnership", "Other"] as const;
export type ContactSubject = (typeof CONTACT_SUBJECTS)[number];

export const COMPANY = {
  addressLines: ["11th Floor, Ebène Views (Ex Bramer House)", "Hotel Avenue, Ebène", "Mauritius"],
  email: "greatjobs@tropicalconsultingltd.com",
  phone: "59763550",
} as const;
