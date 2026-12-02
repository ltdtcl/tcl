"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/departments";
import { CATEGORIES, PRIORITIES, STATUSES, isKey, isOpenStatus, type Status } from "@/lib/tickets";
import { createAdminClient, hasServiceKey } from "@/lib/supabase/admin";

export type TicketState = { error?: string };

export async function createTicket(_prev: TicketState, formData: FormData): Promise<TicketState> {
  const session = await getViewer();
  if (!session) return { error: "Your session has expired. Please sign in again." };
  const { supabase, viewer } = session;

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const department = String(formData.get("department") ?? "");
  const category = formData.get("category");
  const priority = formData.get("priority");

  if (title.length < 5 || title.length > 140) return { error: "Please enter a short subject (5–140 characters)." };
  if (description.length < 10 || description.length > 5000) return { error: "Please describe the problem (at least 10 characters)." };
  if (!(DEPARTMENTS as readonly string[]).includes(department)) return { error: "Please choose your department." };
  if (!isKey(CATEGORIES, category)) return { error: "Please choose a category." };
  if (!isKey(PRIORITIES, priority)) return { error: "Please choose a priority." };

  const { data, error } = await supabase
    .from("tickets")
    .insert({ title, description, department, category, priority, requester_id: viewer.id, requester_name: viewer.name })
    .select("id")
    .single();
  if (error || !data) return { error: error?.message ?? "Could not create the ticket." };

  revalidatePath("/tickets");
  redirect(`/tickets/${data.id}`);
}

export async function addComment(formData: FormData) {
  const session = await getViewer();
  if (!session) return;
  const { supabase, viewer } = session;
  const ticketId = String(formData.get("ticket_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!ticketId || body.length < 1 || body.length > 5000) return;
  // The database also forces is_internal = false for non-IT users.
  const internal = viewer.isIT && formData.get("internal") === "on";

  await supabase.from("ticket_comments").insert({
    ticket_id: ticketId,
    body,
    is_internal: internal,
    author_id: viewer.id,
    author_name: viewer.name,
  });
  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath("/tickets");
}

export async function updateTicket(formData: FormData) {
  const session = await getViewer();
  if (!session || !session.viewer.isIT) return;
  const { supabase, viewer } = session;
  const ticketId = String(formData.get("ticket_id") ?? "");
  const status = formData.get("status");
  const priority = formData.get("priority");
  const assignee = String(formData.get("assignee") ?? "keep");
  if (!ticketId || !isKey(STATUSES, status) || !isKey(PRIORITIES, priority)) return;

  const patch: Record<string, unknown> = { status, priority };
  // Keep the resolution date in step with the status (needed for the statistics).
  const { data: cur } = await supabase.from("tickets").select("resolved_at").eq("id", ticketId).maybeSingle();
  patch.resolved_at = status === "resolved" || status === "closed" ? (cur?.resolved_at ?? new Date().toISOString()) : null;
  if (assignee === "me") { patch.assigned_to = viewer.id; patch.assigned_name = viewer.name; }
  else if (assignee === "none") { patch.assigned_to = null; patch.assigned_name = null; }
  else if (/^[0-9a-f-]{36}$/i.test(assignee) && hasServiceKey()) {
    // Assign to a colleague: only IT agents and administrators can be assigned.
    const { data: agent } = await createAdminClient().from("profiles").select("id,full_name,role,is_it_agent").eq("id", assignee).maybeSingle();
    if (agent && (agent.is_it_agent || agent.role === "admin")) { patch.assigned_to = agent.id; patch.assigned_name = agent.full_name || "IT team"; }
  }

  await supabase.from("tickets").update(patch).eq("id", ticketId);
  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath("/tickets");
}

/** The person who opened a ticket can mark it as resolved, or reopen it if the problem is back. */
export async function requesterAction(formData: FormData) {
  const session = await getViewer();
  if (!session || !hasServiceKey()) return;
  const { supabase, viewer } = session;
  const ticketId = String(formData.get("ticket_id") ?? "");
  const act = formData.get("act");
  if (!/^[0-9a-f-]{36}$/i.test(ticketId) || (act !== "resolve" && act !== "reopen")) return;

  const { data: t } = await supabase.from("tickets").select("id,status,requester_id").eq("id", ticketId).maybeSingle();
  if (!t || t.requester_id !== viewer.id) return;
  if (act === "resolve" && !isOpenStatus(t.status as Status)) return;
  if (act === "reopen" && t.status !== "resolved") return;

  const patch = act === "resolve"
    ? { status: "resolved", resolved_at: new Date().toISOString() }
    : { status: "open", resolved_at: null };
  const { error } = await createAdminClient().from("tickets").update(patch).eq("id", ticketId);
  if (error) return;

  await supabase.from("ticket_comments").insert({
    ticket_id: ticketId,
    body: act === "resolve" ? "The requester marked this ticket as resolved." : "The requester reopened this ticket.",
    is_internal: false,
    author_id: viewer.id,
    author_name: viewer.name,
  });
  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath("/tickets");
}
