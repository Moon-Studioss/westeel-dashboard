import { z } from "zod";

export const PROJECT_STATUSES = ["active", "on_hold", "closed", "cancelled"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const MILESTONE_STATUSES = ["pending", "done"] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

export const DELAY_REASONS = [
  "weather",
  "client_site_not_ready",
  "material_delay",
  "drawings_pending",
  "labour_shortage",
  "payment_delay",
  "other",
] as const;
export type DelayReason = (typeof DELAY_REASONS)[number];

export const DELAY_REASON_LABELS: Record<DelayReason, string> = {
  weather: "Weather",
  client_site_not_ready: "Client site not ready",
  material_delay: "Material or supply delay",
  drawings_pending: "Drawings or approvals pending",
  labour_shortage: "Labour shortage",
  payment_delay: "Payment hold",
  other: "Other",
};

export interface ProjectStage {
  id: string;
  position: number;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectMilestone {
  id: string;
  project_id: string;
  stage_id: string | null;
  title: string;
  planned_date: string | null;
  actual_date: string | null;
  status: MilestoneStatus;
  delay_reason: DelayReason | null;
  delay_note: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  stage?: ProjectStage | null;
}

export interface ProjectDetail {
  id: string;
  code: string;
  name: string;
  customer_id: string | null;
  quotation_id: string | null;
  site_location: string;
  site_contact_name: string | null;
  site_contact_phone: string | null;
  current_stage_id: string | null;
  start_date: string;
  planned_completion_date: string;
  actual_completion_date: string | null;
  steel_tons: number | null;
  detailing_start?: string | null;
  detailing_finish?: string | null;
  fabrication_start?: string | null;
  fabrication_finish?: string | null;
  erection_start?: string | null;
  erection_finish?: string | null;
  status: ProjectStatus;
  notes: string | null;
  is_archived: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  current_stage?: ProjectStage | null;
  milestones?: ProjectMilestone[];
}

/** Blank means "not known yet". */
const steelTons = z.preprocess((v) => (v === "" || v === null || v === undefined ? null : v), z.coerce.number().min(0, "Steel weight cannot be negative").max(1e6).nullable());

const planDate = z.preprocess((v) => (v === "" || v === undefined ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable());

/** Steel weight and the planned start and finish of detailing, fabrication and erection. */
export const ProductionPlanSchema = z
  .object({
    id: z.string().uuid(),
    steel_tons: steelTons,
    detailing_start: planDate,
    detailing_finish: planDate,
    fabrication_start: planDate,
    fabrication_finish: planDate,
    erection_start: planDate,
    erection_finish: planDate,
  })
  .refine(
    (p) => (["detailing", "fabrication", "erection"] as const).every((a) => !p[`${a}_start`] || !p[`${a}_finish`] || p[`${a}_finish`]! >= p[`${a}_start`]!),
    "A finish date cannot be before its start date.",
  );

export const CreateProjectSchema = z.object({
  name: z.string().min(2, "Project name must be at least 2 characters"),
  site_location: z.string().min(2, "Site location is required"),
  site_contact_name: z.string().optional().nullable(),
  site_contact_phone: z.string().optional().nullable(),
  current_stage_id: z.string().uuid("Invalid stage ID").optional().nullable(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be YYYY-MM-DD"),
  planned_completion_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Planned completion date must be YYYY-MM-DD"),
  steel_tons: steelTons,
  notes: z.string().optional().nullable(),
});

export const UpdateProjectStageSchema = z.object({
  project_id: z.string().uuid("Invalid project ID"),
  stage_id: z.string().uuid("Invalid stage ID"),
});

export const CreateMilestoneSchema = z.object({
  project_id: z.string().uuid("Invalid project ID"),
  stage_id: z.string().uuid("Invalid stage ID").optional().nullable(),
  title: z.string().min(1, "Milestone title is required"),
  planned_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Planned date must be YYYY-MM-DD")
    .optional()
    .nullable()
    .or(z.literal("")),
  position: z.number().int().optional().default(0),
});

export const UpdateMilestoneSchema = z.object({
  milestone_id: z.string().uuid("Invalid milestone ID"),
  project_id: z.string().uuid("Invalid project ID"),
  title: z.string().min(1, "Milestone title is required"),
  planned_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Planned date must be YYYY-MM-DD")
    .optional()
    .nullable()
    .or(z.literal("")),
  actual_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Actual date must be YYYY-MM-DD")
    .optional()
    .nullable()
    .or(z.literal("")),
  status: z.enum(MILESTONE_STATUSES),
  delay_reason: z.enum(DELAY_REASONS).optional().nullable().or(z.literal("")),
  delay_note: z.string().optional().nullable(),
});
