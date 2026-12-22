import { z } from "zod";

export type DailyTarget = {
  id: string;
  target_date: string;
  title: string;
  target_qty: number | null;
  unit: string | null;
  achieved_qty: number | null;
  note: string | null;
  assigned_to: string;
  assignee: { full_name: string } | null;
};

/** Ready-made daily targets for each job (key = ROLE_CHOICES value); the owner can still type any other target. */
export const TARGET_TEMPLATES: Record<string, { label: string; unit: string }[]> = {
  accounts: [
    { label: "Invoices raised", unit: "invoices" },
    { label: "Payments collected", unit: "₹ lakh" },
    { label: "Overdue invoices chased", unit: "invoices" },
    { label: "Bills and expenses entered", unit: "entries" },
    { label: "Purchase orders raised", unit: "POs" },
    { label: "Vendor payments made", unit: "payments" },
  ],
  project_manager: [
    { label: "Tons detailed", unit: "MT" },
    { label: "Tons fabricated", unit: "MT" },
    { label: "Tons erected", unit: "MT" },
    { label: "Drawings issued", unit: "drawings" },
  ],
  sales: [
    { label: "Tele-calls", unit: "calls" },
    { label: "Site visits", unit: "visits" },
    { label: "Enquiries logged", unit: "enquiries" },
    { label: "Follow-ups done", unit: "follow-ups" },
    { label: "Quotes sent", unit: "quotes" },
  ],
};

/** Met when the number is reached, or (for a target without a number) once anything is filled in. */
export function targetState(t: Pick<DailyTarget, "target_qty" | "achieved_qty" | "note">): "met" | "short" | "open" {
  if (t.achieved_qty === null && !t.note) return "open";
  if (t.target_qty === null) return "met";
  return (t.achieved_qty ?? 0) >= t.target_qty ? "met" : "short";
}

const qty = z.preprocess((v) => (v === "" || v === null || v === undefined ? null : v), z.coerce.number().min(0, "Cannot be negative").max(1e9).nullable());
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");

export const CreateTargetSchema = z.object({
  target_date: isoDate,
  assigned_to: z.string().uuid("Pick who this target is for"),
  title: z.string().trim().min(1, "Say what the target is").max(200),
  target_qty: qty,
  unit: z.string().trim().max(20).optional().transform((u) => u || null),
});

export const UpdateAchievedSchema = z.object({
  id: z.string().uuid(),
  achieved_qty: qty,
  note: z.string().trim().max(500).optional().transform((n) => n || null),
});

export const CopyTargetsSchema = z.object({ to: isoDate });
