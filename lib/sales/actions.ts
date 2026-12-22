"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  CreateCustomerSchema,
  UpdateCustomerSchema,
  CreateEnquirySchema,
  BookMeetingSchema,
  UpdateEnquirySchema,
  MarkEnquiryLostSchema,
  QuickLogFollowupSchema,
  CreateQuotationSchema,
  UpdateQuotationStatusSchema,
  ConvertQuotationToProjectSchema,
  ManageLeadSourceSchema,
  ManageLostReasonSchema,
} from "./types";
import { validateEnquiryLost, shouldTransitionEnquiryToQuoted, needsOwnerApproval, WIN_REASONS } from "@/lib/rules/sales";
import { getMinMarginPerTon, setMinMarginPerTon } from "@/lib/settings/flags";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Whether the signed-in user is the owner or the Sales Manager. */
async function salesRole(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  const r = (data || []).map((x) => x.role as string);
  return { isDirector: r.includes("director"), isSales: r.includes("sales") };
}

function refreshSales() {
  for (const p of ["/admin/sales", "/admin/sales-overview", "/employee", "/employee/enquiries", "/employee/quick-log", "/employee/sales-team"]) revalidatePath(p);
}

/**
 * 1. Customer Actions
 */
export async function createCustomerAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Authentication required" };

  const rawData = {
    name: formData.get("name"),
    contact_person: formData.get("contact_person") || null,
    phone: formData.get("phone") || null,
    email: formData.get("email") || null,
    address: formData.get("address") || null,
    notes: formData.get("notes") || null,
  };

  const parsed = CreateCustomerSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid customer data" };
  }

  const { data, error } = await supabase
    .from("customers")
    .insert({
      ...parsed.data,
      created_by: user.id,
    })
    .select("id, name")
    .single();

  if (error || !data) {
    return { error: error?.message || "Failed to create customer" };
  }

  refreshSales();
  revalidatePath("/employee/enquiries");
  return { success: true, customerId: data.id, customerName: data.name };
}

export async function updateCustomerAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();

  const rawData = {
    id: formData.get("id"),
    name: formData.get("name"),
    contact_person: formData.get("contact_person") || null,
    phone: formData.get("phone") || null,
    email: formData.get("email") || null,
    address: formData.get("address") || null,
    notes: formData.get("notes") || null,
  };

  const parsed = UpdateCustomerSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid customer update" };
  }

  const { error } = await supabase
    .from("customers")
    .update({
      name: parsed.data.name,
      contact_person: parsed.data.contact_person,
      phone: parsed.data.phone,
      email: parsed.data.email,
      address: parsed.data.address,
      notes: parsed.data.notes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { error: error.message };
  }

  refreshSales();
  revalidatePath("/employee/enquiries");
  return { success: true };
}

/**
 * 2. Enquiry Actions
 */
/** The meeting box gives "YYYY-MM-DDTHH:mm" with no zone; this business runs on IST. */
const istIso = (local: string) => `${local}:00+05:30`;

export async function createEnquiryAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Authentication required" };

  const rawData = {
    customer_id: formData.get("customer_id"),
    title: formData.get("title"),
    requirement: formData.get("requirement") || null,
    expected_value_excl_gst: formData.get("expected_value_excl_gst") || 0,
    source_id: formData.get("source_id") || null,
    assigned_to: formData.get("assigned_to") || user.id,
    next_followup_date: formData.get("next_followup_date") || null,
    meeting_at: formData.get("meeting_at") || null,
    handled_by: formData.get("handled_by") || null,
  };

  const parsed = CreateEnquirySchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Validation failed" };
  }

  const { data, error } = await supabase
    .from("enquiries")
    .insert({
      customer_id: parsed.data.customer_id,
      title: parsed.data.title,
      requirement: parsed.data.requirement,
      expected_value_excl_gst: parsed.data.expected_value_excl_gst,
      source_id: parsed.data.source_id || null,
      assigned_to: parsed.data.assigned_to || user.id,
      next_followup_date: parsed.data.next_followup_date || null,
      ...(parsed.data.meeting_at ? { meeting_at: istIso(parsed.data.meeting_at) } : {}),
      ...(parsed.data.handled_by ? { handled_by: parsed.data.handled_by } : {}),
      status: "open",
      created_by: user.id,
    })
    .select("id, title")
    .single();

  if (error || !data) {
    return { error: error?.message || "Failed to create enquiry" };
  }

  refreshSales();
  revalidatePath("/employee/enquiries");
  return { success: true, enquiryId: data.id };
}

export async function updateEnquiryAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();

  const rawData = {
    id: formData.get("id"),
    customer_id: formData.get("customer_id"),
    title: formData.get("title"),
    requirement: formData.get("requirement") || null,
    expected_value_excl_gst: formData.get("expected_value_excl_gst") || 0,
    source_id: formData.get("source_id") || null,
    assigned_to: formData.get("assigned_to") || null,
    next_followup_date: formData.get("next_followup_date") || null,
    status: formData.get("status") || "open",
  };

  const parsed = UpdateEnquirySchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Validation failed" };
  }

  const { error } = await supabase
    .from("enquiries")
    .update({
      customer_id: parsed.data.customer_id,
      title: parsed.data.title,
      requirement: parsed.data.requirement,
      expected_value_excl_gst: parsed.data.expected_value_excl_gst,
      source_id: parsed.data.source_id || null,
      assigned_to: parsed.data.assigned_to || null,
      next_followup_date: parsed.data.next_followup_date || null,
      status: parsed.data.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { error: error.message };
  }

  refreshSales();
  revalidatePath("/employee/enquiries");
  return { success: true };
}

/** Lead generator confirms a client meeting and hands the lead to a field salesperson. */
export async function bookMeetingAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();

  const parsed = BookMeetingSchema.safeParse({
    id: formData.get("id"),
    meeting_at: formData.get("meeting_at"),
    assigned_to: formData.get("assigned_to") || null,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Validation failed" };
  }

  const { error } = await supabase
    .from("enquiries")
    .update({
      meeting_at: istIso(parsed.data.meeting_at),
      ...(parsed.data.assigned_to ? { assigned_to: parsed.data.assigned_to } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.id);

  if (error) return { error: error.message };

  refreshSales();
  revalidatePath("/employee/enquiries");
  revalidatePath("/employee");
  return { success: true };
}

/**
 * Rule S5: Mark Enquiry Lost Action
 * Strictly requires a lost_reason_id.
 */
export async function markEnquiryLostAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();

  const rawData = {
    enquiry_id: formData.get("enquiry_id"),
    lost_reason_id: formData.get("lost_reason_id"),
    lost_note: formData.get("lost_note") || null,
  };

  const parsed = MarkEnquiryLostSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Lost reason is required per Rule S5" };
  }

  const lostCheck = validateEnquiryLost(parsed.data.lost_reason_id);
  if (!lostCheck.valid) {
    return { error: lostCheck.error || "Lost reason required" };
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("enquiries")
    .update({
      status: "lost",
      lost_reason_id: parsed.data.lost_reason_id,
      lost_note: parsed.data.lost_note,
      lost_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", parsed.data.enquiry_id);

  if (error) {
    return { error: error.message };
  }

  refreshSales();
  revalidatePath("/employee/enquiries");
  return { success: true };
}

/**
 * 3. Quick-Log Follow-up Action (Under 10 seconds on mobile)
 */
export async function quickLogFollowupAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Authentication required" };

  const rawData = {
    enquiry_id: formData.get("enquiry_id"),
    kind: formData.get("kind"),
    followup_date: formData.get("followup_date") || new Date().toISOString().split("T")[0],
    attendees: formData.get("attendees") || null,
    note: formData.get("note") || null,
    next_followup_date: formData.get("next_followup_date") || null,
    done_by: formData.get("done_by") || null,
  };

  const parsed = QuickLogFollowupSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid follow-up data" };
  }

  // 1. Insert follow-up record
  const { data: followup, error: insertErr } = await supabase
    .from("enquiry_followups")
    .insert({
      enquiry_id: parsed.data.enquiry_id,
      kind: parsed.data.kind,
      followup_date: parsed.data.followup_date,
      attendees: parsed.data.attendees,
      note: parsed.data.note,
      ...(parsed.data.done_by ? { done_by: parsed.data.done_by } : {}),
      created_by: user.id,
    })
    .select("id")
    .single();

  if (insertErr || !followup) {
    return { error: insertErr?.message || "Failed to log follow-up" };
  }

  // 2. Optionally update enquiry's next_followup_date
  if (parsed.data.next_followup_date) {
    await supabase
      .from("enquiries")
      .update({
        next_followup_date: parsed.data.next_followup_date,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.enquiry_id);
  }

  refreshSales();
  revalidatePath("/employee/quick-log");
  revalidatePath("/employee/enquiries");
  return { success: true, followupId: followup.id };
}

/**
 * 4. Quotation Actions
 */
export async function createQuotationAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Authentication required" };

  const rawData = {
    enquiry_id: formData.get("enquiry_id"),
    amount_excl_gst: formData.get("amount_excl_gst"),
    validity_date: formData.get("validity_date") || null,
    notes: formData.get("notes") || null,
    status: formData.get("status") || "draft",
    steel_tons: formData.get("steel_tons"),
    estimated_cost: formData.get("estimated_cost"),
  };

  const parsed = CreateQuotationSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Validation failed" };
  }

  const { isDirector } = await salesRole(supabase, user.id);
  const held = !isDirector && parsed.data.status !== "draft" && needsOwnerApproval(parsed.data, await getMinMarginPerTon());
  if (held) parsed.data.status = "draft";

  // Generate unique quote number via database RPC
  const { data: quoteNum, error: quoteNumErr } = await supabase.rpc("generate_quotation_number");
  if (quoteNumErr || !quoteNum) {
    return { error: quoteNumErr?.message || "Failed to generate quotation number" };
  }

  // Each new quote on an enquiry is its next version (enquiry and version are unique together).
  const { data: last } = await supabase
    .from("quotations")
    .select("version")
    .eq("enquiry_id", parsed.data.enquiry_id)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const version = (last?.version ?? 0) + 1;
  const quoteNumberWithVersion = version > 1 ? `${quoteNum}-v${version}` : quoteNum;

  const nowIso = new Date().toISOString();
  const isSent = parsed.data.status === "sent";

  const { data: quote, error: quoteErr } = await supabase
    .from("quotations")
    .insert({
      enquiry_id: parsed.data.enquiry_id,
      quote_number: quoteNumberWithVersion,
      version,
      amount_excl_gst: parsed.data.amount_excl_gst,
      validity_date: parsed.data.validity_date || null,
      status: parsed.data.status,
      sent_at: isSent ? nowIso : null,
      notes: parsed.data.notes,
      steel_tons: parsed.data.steel_tons,
      estimated_cost: parsed.data.estimated_cost,
      approval_status: held ? "requested" : null,
      created_by: user.id,
    })
    .select("id, quote_number")
    .single();

  if (quoteErr || !quote) {
    return { error: quoteErr?.message || "Failed to create quotation" };
  }

  // Rule S3 check: If created directly in sent status, transition open enquiry to quoted
  if (isSent) {
    const { data: enq } = await supabase
      .from("enquiries")
      .select("status")
      .eq("id", parsed.data.enquiry_id)
      .single();

    if (enq && shouldTransitionEnquiryToQuoted(enq.status, "sent")) {
      await supabase
        .from("enquiries")
        .update({ status: "quoted", updated_at: nowIso })
        .eq("id", parsed.data.enquiry_id);
    }
  }

  refreshSales();
  revalidatePath("/employee/enquiries");
  revalidatePath("/admin/sales-overview");
  return { success: true, quoteId: quote.id, quoteNumber: quote.quote_number, held };
}

/**
 * Updates quotation status (Rule S3: sent sets sent_at and moves enquiry to quoted)
 */
export async function updateQuotationStatusAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();

  const rawData = {
    quotation_id: formData.get("quotation_id"),
    status: formData.get("status"),
    validity_date: formData.get("validity_date") || null,
    notes: formData.get("notes") || null,
  };

  const parsed = UpdateQuotationStatusSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Validation failed" };
  }

  // Fetch current quote
  const { data: quote, error: fetchErr } = await supabase
    .from("quotations")
    .select("id, enquiry_id, status, sent_at, accepted_at")
    .eq("id", parsed.data.quotation_id)
    .single();

  if (fetchErr || !quote) {
    return { error: "Quotation not found" };
  }

  const nowIso = new Date().toISOString();
  const updates: Record<string, unknown> = {
    status: parsed.data.status,
    updated_at: nowIso,
  };

  if (parsed.data.validity_date) {
    updates.validity_date = parsed.data.validity_date;
  }
  if (parsed.data.notes !== undefined) {
    updates.notes = parsed.data.notes;
  }

  // Rule S3: Setting to sent sets sent_at
  if (parsed.data.status === "sent" && !quote.sent_at) {
    updates.sent_at = nowIso;
  }

  // Setting to accepted sets accepted_at
  if (parsed.data.status === "accepted" && !quote.accepted_at) {
    updates.accepted_at = nowIso;
  }

  const { error: updateErr } = await supabase
    .from("quotations")
    .update(updates)
    .eq("id", parsed.data.quotation_id);

  if (updateErr) {
    return { error: updateErr.message };
  }

  // Rule S3: transition enquiry from open to quoted if quotation is sent
  if (parsed.data.status === "sent") {
    const { data: enq } = await supabase
      .from("enquiries")
      .select("status")
      .eq("id", quote.enquiry_id)
      .single();

    if (enq && shouldTransitionEnquiryToQuoted(enq.status, "sent")) {
      await supabase
        .from("enquiries")
        .update({ status: "quoted", updated_at: nowIso })
        .eq("id", quote.enquiry_id);
    }
  }

  refreshSales();
  revalidatePath("/employee/enquiries");
  return { success: true };
}

/**
 * 5. Rule S12: Quotation to Project Conversion Action
 * Single database transaction via RPC convert_quotation_to_project.
 */
export async function convertQuotationToProjectAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();

  const rawData = {
    quotation_id: formData.get("quotation_id"),
    start_date: formData.get("start_date") || new Date().toISOString().split("T")[0],
    planned_completion_date: formData.get("planned_completion_date") || null,
  };

  const parsed = ConvertQuotationToProjectSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Validation failed" };
  }

  // Call PostgreSQL RPC function for atomic execution
  const { data: rpcRes, error: rpcErr } = await supabase.rpc("convert_quotation_to_project", {
    p_quotation_id: parsed.data.quotation_id,
    p_start_date: parsed.data.start_date,
    p_planned_completion_date: parsed.data.planned_completion_date || null,
  });

  if (rpcErr || !rpcRes) {
    return { error: rpcErr?.message || "Failed to convert quotation to project" };
  }

  revalidatePath("/admin/projects");
  refreshSales();
  revalidatePath("/employee/enquiries");
  return {
    success: true,
    projectId: rpcRes.project_id,
    projectCode: rpcRes.project_code,
  };
}

/**
 * 6. Lead Source & Lost Reason Settings Actions
 */
export async function createLeadSourceAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();
  const rawData = {
    name: formData.get("name"),
    is_active: true,
  };

  const parsed = ManageLeadSourceSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid source name" };
  }

  const { error } = await supabase.from("lead_sources").insert(parsed.data);
  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin/settings");
  refreshSales();
  return { success: true };
}

export async function toggleLeadSourceAction(id: string, currentStatus: boolean) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("lead_sources")
    .update({ is_active: !currentStatus, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { error: error.message };

  revalidatePath("/admin/settings");
  refreshSales();
  return { success: true };
}

export async function createLostReasonAction(prevState: unknown, formData: FormData) {
  const supabase = await createClient();
  const rawData = {
    name: formData.get("name"),
    is_active: true,
  };

  const parsed = ManageLostReasonSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid lost reason" };
  }

  const { error } = await supabase.from("lost_reasons").insert(parsed.data);
  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin/settings");
  refreshSales();
  return { success: true };
}

export async function toggleLostReasonAction(id: string, currentStatus: boolean) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("lost_reasons")
    .update({ is_active: !currentStatus, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { error: error.message };

  revalidatePath("/admin/settings");
  refreshSales();
  return { success: true };
}

/** The Sales Manager asks the owner to approve a quote below the minimum margin per ton. */
export async function requestQuoteApprovalAction(quotationId: string) {
  if (!z.string().uuid().safeParse(quotationId).success) return { error: "Invalid quote" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again." };
  const { data, error } = await supabase
    .from("quotations")
    .update({ approval_status: "requested", updated_at: new Date().toISOString() })
    .eq("id", quotationId)
    .eq("status", "draft")
    .or("approval_status.is.null,approval_status.eq.rejected")
    .select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "This quote is already with the owner or already sent." };
  refreshSales();
  return { success: true };
}

/** The owner approves or rejects a quote that is below the minimum margin per ton. */
export async function decideQuoteApprovalAction(quotationId: string, approve: boolean) {
  if (!z.string().uuid().safeParse(quotationId).success) return { error: "Invalid quote" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again." };
  if (!(await salesRole(supabase, user.id)).isDirector) return { error: "Only the owner can approve quotes." };
  const { data, error } = await supabase
    .from("quotations")
    .update({
      approval_status: approve ? "approved" : "rejected",
      approved_by: approve ? user.id : null,
      approved_at: approve ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", quotationId)
    .eq("approval_status", "requested")
    .select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "This quote is no longer waiting for you." };
  refreshSales();
  return { success: true };
}

const CloseQuoteSchema = z.discriminatedUnion("outcome", [
  z.object({ quotationId: z.string().uuid(), outcome: z.literal("won"), winReason: z.enum(Object.keys(WIN_REASONS) as [keyof typeof WIN_REASONS, ...(keyof typeof WIN_REASONS)[]], { message: "Pick why it was won" }) }),
  z.object({ quotationId: z.string().uuid(), outcome: z.literal("lost"), lostReasonId: z.string().uuid("Pick why it was lost"), note: z.string().trim().max(1000).optional() }),
]);

/** Weekly close-out of an open quote: won (accepted, with the reason) or lost (with the reason). */
export async function closeQuoteAction(input: { quotationId: string; outcome: string; winReason?: string; lostReasonId?: string; note?: string }) {
  const parsed = CloseQuoteSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details." };
  const d = parsed.data;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again." };
  const role = await salesRole(supabase, user.id);
  if (!role.isDirector && !role.isSales) return { error: "Only the owner or the Sales Manager can do this." };

  const { data: quote } = await supabase.from("quotations").select("id, enquiry_id, status").eq("id", d.quotationId).maybeSingle();
  if (!quote) return { error: "Quote not found." };
  if (quote.status !== "sent" && quote.status !== "negotiating") return { error: "Only a sent quote can be closed." };

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("quotations")
    .update(d.outcome === "won" ? { status: "accepted", accepted_at: now, updated_at: now } : { status: "rejected", updated_at: now })
    .eq("id", d.quotationId);
  if (error) return { error: error.message };

  const { error: enqError } = await supabase
    .from("enquiries")
    .update(
      d.outcome === "won"
        ? { win_reason: d.winReason, updated_at: now }
        : { status: "lost", lost_reason_id: d.lostReasonId, lost_note: d.note || null, lost_at: now, updated_at: now },
    )
    .eq("id", quote.enquiry_id);
  if (enqError) return { error: enqError.message };
  // Older versions of the same quote are closed with it.
  const { error: restError } = await supabase
    .from("quotations")
    .update({ status: "rejected", updated_at: now })
    .eq("enquiry_id", quote.enquiry_id)
    .neq("id", d.quotationId)
    .in("status", ["draft", "sent", "negotiating"]);
  if (restError) return { error: restError.message };
  refreshSales();
  return { success: true };
}

/** The owner's minimum margin per ton (rupees; blank removes it). */
export async function saveMinMarginAction(value: string) {
  const parsed = z.preprocess((v) => (v === "" ? null : v), z.coerce.number().int("Whole rupees only").positive("Enter a positive amount").max(1e7).nullable()).safeParse(value);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Enter the minimum margin per ton." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again." };
  if (!(await salesRole(supabase, user.id)).isDirector) return { error: "Only the owner can set this." };
  const err = await setMinMarginPerTon(parsed.data);
  if (err) return { error: err };
  refreshSales();
  return { success: true };
}

const TeamMemberSchema = z.object({ name: z.string().trim().min(1, "Enter a name").max(100), role: z.enum(["field", "tele"]) });

/** Add someone to the sales team (field sales or tele-calling; they do not log in). */
export async function addSalesTeamMemberAction(input: { name: string; role: string }) {
  const parsed = TeamMemberSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again." };
  const role = await salesRole(supabase, user.id);
  if (!role.isDirector && !role.isSales) return { error: "Only the owner or the Sales Manager can do this." };
  const { error } = await supabase.from("sales_team").insert({ ...parsed.data, created_by: user.id });
  if (error) return { error: error.message };
  refreshSales();
  return { success: true };
}

/** Someone leaves or returns; their past calls and leads keep their name. */
export async function setSalesTeamMemberActiveAction(id: string, active: boolean) {
  if (!z.string().uuid().safeParse(id).success) return { error: "Invalid person" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again." };
  const role = await salesRole(supabase, user.id);
  if (!role.isDirector && !role.isSales) return { error: "Only the owner or the Sales Manager can do this." };
  const { data, error } = await supabase.from("sales_team").update({ is_active: active, updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "Not found." };
  refreshSales();
  return { success: true };
}

/** Hand a lead to a team member (or take it back). */
export async function setEnquiryHandlerAction(enquiryId: string, memberId: string) {
  if (!z.string().uuid().safeParse(enquiryId).success || (memberId && !z.string().uuid().safeParse(memberId).success)) return { error: "Invalid choice" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again." };
  const { data, error } = await supabase.from("enquiries").update({ handled_by: memberId || null, updated_at: new Date().toISOString() }).eq("id", enquiryId).select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "You cannot change this enquiry." };
  refreshSales();
  return { success: true };
}
