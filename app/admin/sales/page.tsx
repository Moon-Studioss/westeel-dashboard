import { connection } from "next/server";
import { Suspense } from "react";
import {
  getEnquiries,
  getQuotations,
  getCustomers,
  getLeadSources,
  getLostReasons,
  getSalespeople,
  getSalesAlerts,
} from "@/lib/sales/queries";
import { SalesWorkspaceClient } from "./sales-client";
import { getSalesTeam } from "@/lib/sales/board";
import { getMinMarginPerTon } from "@/lib/settings/flags";
import { PageSkeleton } from "@/components/skeleton";


async function SalesWorkspaceContent() {
  await connection();
  const [
    enquiries,
    quotations,
    customers,
    leadSources,
    lostReasons,
    salespeople,
    alerts,
    team,
    minMargin,
  ] = await Promise.all([
    getEnquiries(),
    getQuotations(),
    getCustomers(),
    getLeadSources(),
    getLostReasons(),
    getSalespeople(),
    getSalesAlerts(),
    getSalesTeam(),
    getMinMarginPerTon(),
  ]);

  return (
    <SalesWorkspaceClient
      initialEnquiries={enquiries}
      initialQuotations={quotations}
      initialCustomers={customers}
      leadSources={leadSources}
      lostReasons={lostReasons}
      salespeople={salespeople}
      salesAlerts={alerts}
      team={team}
      minMargin={minMargin}
    />
  );
}

export default function AdminSalesPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <SalesWorkspaceContent />
    </Suspense>
  );
}
