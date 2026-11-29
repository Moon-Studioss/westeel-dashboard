import { Suspense } from "react";
import { createEmployeePortalClient } from "@/lib/supabase/server-employee";
import { connection } from "next/server";
import { getPurchaseQueueData, getCostCategories } from "@/lib/costs/queries";
import { OrdersClient, QueueOrderItem } from "@/app/admin/orders/orders-client";
import { PageSkeleton } from "@/components/skeleton";

async function EmployeeOrdersContent() {
  await connection();
  const supabase = await createEmployeePortalClient();

  const [orders, categories, projectsRes] = await Promise.all([
    getPurchaseQueueData(),
    getCostCategories(),
    supabase
      .from("projects")
      .select("id, code, name")
      .eq("is_archived", false)
      .order("code"),
  ]);

  const projects = projectsRes.data || [];

  return (
    <div>
      <OrdersClient
        orders={orders as unknown as QueueOrderItem[]}
        categories={categories}
        projects={projects}
        isDirector={false}
        isPurchase={true}
        baseHref="/employee"
      />
    </div>
  );
}

export default function EmployeeVendorOrdersPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <EmployeeOrdersContent />
    </Suspense>
  );
}
