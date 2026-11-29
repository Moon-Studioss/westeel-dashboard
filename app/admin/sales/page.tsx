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
  ] = await Promise.all([
    getEnquiries(),
    getQuotations(),
    getCustomers(),
    getLeadSources(),
    getLostReasons(),
    getSalespeople(),
    getSalesAlerts(),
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
