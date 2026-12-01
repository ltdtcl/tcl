"use server";
import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { CAREER_DESC_MAX, CAREER_DESC_MIN, CAREER_TITLE_MAX, EMPLOYMENT_TYPES } from "@/lib/career-rules";

export type CareerState = { ok?: boolean; error?: string; message?: string };

const refresh = () => { revalidatePath("/careers"); revalidatePath("/hr/careers"); };
const NOT_ALLOWED = "Only an administrator or HR can manage job openings.";
const dbMessage = (m: string) =>
  /could not find the table|schema cache|does not exist/i.test(m) ? "Database not up to date: run supabase/careers.sql in the Supabase SQL Editor." : m;

function parseCareer(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const department = String(formData.get("department") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const employment_type = String(formData.get("employment_type") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const is_open = formData.get("is_open") === "on";

  if (title.length < 2 || title.length > CAREER_TITLE_MAX) return { error: `The job title must contain 2–${CAREER_TITLE_MAX} characters.` } as const;
  if (department.length > 80) return { error: "Department must be 80 characters or fewer." } as const;
  if (location.length > 120) return { error: "Location must be 120 characters or fewer." } as const;
  if (employment_type && !(EMPLOYMENT_TYPES as readonly string[]).includes(employment_type)) return { error: "Unknown contract type." } as const;
  if (description.length < CAREER_DESC_MIN) return { error: `Please describe the position (at least ${CAREER_DESC_MIN} characters).` } as const;
  if (description.length > CAREER_DESC_MAX) return { error: `The description is limited to ${CAREER_DESC_MAX} characters.` } as const;
  return { title, department: department || null, location: location || null, employment_type: employment_type || null, description, is_open } as const;
}

export async function createCareer(_prev: CareerState, formData: FormData): Promise<CareerState> {
  const session = await getViewer();
  if (!session) return { error: "Your session has expired. Please sign in again." };
  if (!session.viewer.canManageCareers) return { error: NOT_ALLOWED };
  const career = parseCareer(formData);
  if ("error" in career) return { error: career.error };

  const { error } = await session.supabase.from("careers").insert(career);
  if (error) return { error: dbMessage(error.message) };
  refresh();
  return { ok: true, message: career.is_open ? `“${career.title}” is now published on the Careers page.` : `“${career.title}” has been saved as closed (not visible on the website).` };
}

export async function updateCareer(_prev: CareerState, formData: FormData): Promise<CareerState> {
  const session = await getViewer();
  if (!session) return { error: "Your session has expired. Please sign in again." };
  if (!session.viewer.canManageCareers) return { error: NOT_ALLOWED };
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Position not found." };
  const career = parseCareer(formData);
  if ("error" in career) return { error: career.error };

  const { data, error } = await session.supabase.from("careers").update({ ...career, updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error) return { error: dbMessage(error.message) };
  if (!data?.length) return { error: "The position could not be updated. Has supabase/careers.sql been run?" };
  refresh();
  return { ok: true, message: `“${career.title}” has been updated.` };
}

export async function deleteCareer(_prev: CareerState, formData: FormData): Promise<CareerState> {
  const session = await getViewer();
  if (!session) return { error: "Your session has expired. Please sign in again." };
  if (!session.viewer.canManageCareers) return { error: NOT_ALLOWED };
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Position not found." };

  const { data, error } = await session.supabase.from("careers").delete().eq("id", id).select("id");
  if (error) return { error: dbMessage(error.message) };
  if (!data?.length) return { error: "The position could not be deleted. Has supabase/careers.sql been run?" };
  refresh();
  return { ok: true, message: "Position deleted." };
}
