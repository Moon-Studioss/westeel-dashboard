import { Suspense } from "react";
import { connection } from "next/server";
import { getOverviewBlock1Data } from "@/lib/overview/queries";
import { OverviewClient } from "./overview-client";
import { OverviewToday } from "./overview-today";
import { getDailyTargets } from "@/lib/targets/queries";
import { getProductionData } from "@/lib/production/queries";
import { getIstDateString } from "@/lib/rules/alerts";
import { PageSkeleton } from "@/components/skeleton";

async function OverviewPageContent() {
  await connection();
  const today = getIstDateString();
  const [data, targets, production] = await Promise.all([getOverviewBlock1Data(), getDailyTargets(today), getProductionData(today)]);

  return <OverviewClient data={data} today={<OverviewToday targets={targets} active={production.rows} />} />;
}

export default function AdminOverviewPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <OverviewPageContent />
    </Suspense>
  );
}
