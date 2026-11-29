import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPurchaseQueueData, getCostCategories } from "@/lib/costs/queries";
import { OrdersClient, QueueOrderItem } from "./orders-client";
import { PageSkeleton } from "@/components/skeleton";

async function OrdersContent() {
  await connection();
  const supabase = await createClient();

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
    <OrdersClient
      orders={orders as unknown as QueueOrderItem[]}
      categories={categories}
      projects={projects}
      isDirector={true}
      isPurchase={true}
      baseHref="/x9admin"
    />
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <OrdersContent />
    </Suspense>
  );
}
