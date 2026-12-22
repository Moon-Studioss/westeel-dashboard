import { Suspense } from "react";
import { connection } from "next/server";
import { getIstDateString } from "@/lib/rules/alerts";
import { getSalesBoard } from "@/lib/sales/board";
import { PageHeader } from "@/components/page-kit";
import { PageSkeleton } from "@/components/skeleton";
import { TeamWeek } from "@/components/sales/sales-board";
import { SalesTeamClient } from "./sales-team-client";

async function SalesTeamContent() {
  await connection();
  const b = await getSalesBoard(getIstDateString());
  const people = b.members.filter((t) => t.is_active);
  const unassigned = b.openLeads.filter((l) => !l.handled_by).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Sales team" summary={[`${people.length} active`, unassigned && `${unassigned} open ${unassigned === 1 ? "lead" : "leads"} not handed out`].filter(Boolean).join(" · ")} />
      <TeamWeek b={b} />
      <SalesTeamClient members={b.members} leads={b.openLeads} />
    </div>
  );
}

export default function SalesTeamPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SalesTeamContent />
    </Suspense>
  );
}
