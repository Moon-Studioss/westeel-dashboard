import { connection } from "next/server";
import { Suspense } from "react";
import { getDocumentsList } from "@/lib/documents/queries";
import { EmployeeDrawingsClient } from "./drawings-client";
import { PageSkeleton } from "@/components/skeleton";

async function EmployeeDrawingsContent() {
  await connection();
  const drawings = await getDocumentsList({ category: "drawing" });

  return <EmployeeDrawingsClient initialDrawings={drawings} />;
}

export default function EmployeeDrawingsPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <EmployeeDrawingsContent />
    </Suspense>
  );
}
