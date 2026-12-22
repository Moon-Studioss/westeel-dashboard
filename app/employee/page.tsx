import { Suspense } from "react";
import { connection } from "next/server";
import { getTasksList } from "@/lib/tasks/queries";
import { getProjectsList, getTonsDoneByProject } from "@/lib/projects/queries";
import { getEnquiries } from "@/lib/sales/queries";
import { getDailyTargets } from "@/lib/targets/queries";
import { getIstDateString } from "@/lib/rules/alerts";
import { createEmployeePortalClient } from "@/lib/supabase/server-employee";
import { EmployeeMyWorkClient, Job } from "./my-work-client";
import { AccountsWork } from "./accounts-work";
import { getProductionData } from "@/lib/production/queries";
import { ProductionBoard } from "@/components/production-board";
import { PageSkeleton } from "@/components/skeleton";
import { getSalesBoard } from "@/lib/sales/board";
import { getLostReasons } from "@/lib/sales/queries";
import { SalesBoard } from "@/components/sales/sales-board";

async function EmployeeWorkContent() {
  await connection();
  const supabase = await createEmployeePortalClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const today = getIstDateString();
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  const r = (roles || []).map((x) => x.role as string);
  const job: Job = r.includes("project_manager") ? "project_manager" : r.includes("sales") ? "sales" : r.includes("accounts") ? "accounts" : null;

  const [tasks, targets, projects, tons, reportsToday, enquiries] = await Promise.all([
    getTasksList({ assigneeId: user.id }),
    getDailyTargets(today),
    job === "project_manager" ? getProjectsList() : Promise.resolve([]),
    job === "project_manager" ? getTonsDoneByProject() : Promise.resolve({}),
    job === "project_manager"
      ? supabase.from("site_reports").select("project_id").eq("report_date", today).then(({ data }) => (data || []).map((x) => x.project_id as string))
      : Promise.resolve([]),
    job === "sales" ? getEnquiries() : Promise.resolve([]),
  ]);

  return (
    <EmployeeMyWorkClient
      job={job}
      today={today}
      tasks={tasks}
      targets={targets}
      projects={projects.filter((p) => p.status === "active")}
      tons={tons}
      reportsToday={reportsToday}
      enquiries={enquiries}
      jobWork={job === "accounts" ? <AccountsWork today={today} /> : job === "project_manager" ? <ProjectWork today={today} /> : job === "sales" ? <SalesWork today={today} /> : null}
    />
  );
}

/** The Project Manager's weekly view: plan against tons, reporting gaps, delays and their causes. */
async function ProjectWork({ today }: { today: string }) {
  const { weekStart, rows } = await getProductionData(today);
  return <ProductionBoard rows={rows} weekStart={weekStart} today={today} link="employee" />;
}

/** The Sales Manager's daily and weekly view: quotes to send, follow-ups, open quotes to close, and the team's week. */
async function SalesWork({ today }: { today: string }) {
  const [b, lostReasons] = await Promise.all([getSalesBoard(today), getLostReasons()]);
  return <SalesBoard b={b} lostReasons={lostReasons} link="employee" />;
}

export default function EmployeeWorkPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EmployeeWorkContent />
    </Suspense>
  );
}
