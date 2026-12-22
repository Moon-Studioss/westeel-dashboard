import { Suspense } from "react";
import { connection } from "next/server";
import { getMaterialEntries, getProductionData } from "@/lib/production/queries";
import { getIstDateString } from "@/lib/rules/alerts";
import { PageSkeleton } from "@/components/skeleton";
import { MaterialsClient } from "./materials-client";

async function MaterialsContent() {
  await connection();
  const today = getIstDateString();
  const [{ rows }, entries] = await Promise.all([getProductionData(today), getMaterialEntries()]);
  return <MaterialsClient today={today} projects={rows.map((r) => ({ id: r.id, code: r.code, name: r.name, material: r.material }))} entries={entries} />;
}

export default function MaterialsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MaterialsContent />
    </Suspense>
  );
}
