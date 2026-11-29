import { Suspense } from "react";
import { connection } from "next/server";
import { getOverviewBlock1Data } from "@/lib/overview/queries";
import { OverviewClient } from "./overview-client";
import { PageSkeleton } from "@/components/skeleton";

async function OverviewPageContent() {
  await connection();
  const data = await getOverviewBlock1Data();

  return <OverviewClient data={data} />;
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
