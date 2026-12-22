"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  OrderKind,
  FulfilmentStatus,
  CostCategory,
} from "@/lib/costs/types";
import {
  createVendorOrderAction,
  updateVendorOrderStatusAction,
} from "@/lib/costs/actions";
import { uploadDocumentAction, getSignedDocumentUrlAction } from "@/lib/documents/actions";
import { formatPaise, rupeesToPaise } from "@/lib/money";
import { ShoppingBag, Truck, Plus, Search, Loader2, Check, X, ChevronRight } from "lucide-react";
import { EmptyState, PageHeader, StatusDot, StatusTabs, shortDate } from "@/components/page-kit";
import { rateHistory } from "@/lib/rules/accounts";

export interface QueueOrderItem {
  id: string;
  project_id: string;
  category_id: string;
  kind: OrderKind;
  vendor_name: string;
  description: string;
  amount_excl_gst: number;
  gst_amount: number;
  quantity?: number | string | null;
  unit?: string | null;
  order_date: string;
  expected_delivery_date: string;
  fulfilment_status: FulfilmentStatus;
  delivery_note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  projectCode: string;
  projectName: string;
  categoryName: string;
  createdByName: string;
  isLate: boolean;
  isIssue: boolean;
  isTrouble: boolean;
  daysLate: number;
}

interface OrdersClientProps {
  orders: QueueOrderItem[];
  categories: CostCategory[];
  projects: Array<{ id: string; code: string; name: string }>;
  isDirector: boolean;
  isPurchase?: boolean;
  baseHref?: string; // e.g. "/x9admin" or "/employee"
}

const ORDER_KIND_LABELS: Record<OrderKind, string> = {
  material: "Material",
  fabrication: "Fabrication",
  subcontract: "Subcontract",
  service: "Service",
};

const FULFILMENT_STATUS_LABELS: Record<FulfilmentStatus, { label: string; color: string }> = {
  ordered: { label: "Ordered", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  in_progress: { label: "In Progress", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  partially_fulfilled: { label: "Partially Fulfilled", color: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20" },
  fulfilled: { label: "Fulfilled", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  issue: { label: "Delivery Issue", color: "bg-red-500/10 text-red-400 border-red-500/20" },
  cancelled: { label: "Cancelled", color: "bg-slate-700 text-slate-400 border-slate-600" },
};

function getDefaultDates() {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const delivery = new Date(now.getTime() + 14 * 86400000).toISOString().slice(0, 10);
  return { today, delivery };
}

export function OrdersClient({
  orders,
  categories,
  projects,
  isDirector,
  isPurchase = false,
  baseHref = "/x9admin",
}: OrdersClientProps) {
  const router = useRouter();
  const [defaultDates] = useState(getDefaultDates);
  const canManageOrders = isDirector || isPurchase;

  const todayStr = defaultDates.today;
  const defaultDeliveryDate = defaultDates.delivery;

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [selectedOrderForUpdate, setSelectedOrderForUpdate] = useState<QueueOrderItem | null>(null);

  // Create Form State
  const [orderProjectId, setOrderProjectId] = useState(projects[0]?.id || "");
  const [orderCategory, setOrderCategory] = useState(categories.find((c) => c.is_active)?.id || "");
  const [orderKind, setOrderKind] = useState<OrderKind>("material");
  const [orderVendorName, setOrderVendorName] = useState("");
  const [orderDesc, setOrderDesc] = useState("");
  const [orderAmountExclGst, setOrderAmountExclGst] = useState("");
  const [orderGstAmount, setOrderGstAmount] = useState("0");
  const [orderQty, setOrderQty] = useState("");
  const [orderUnit, setOrderUnit] = useState("");
  const [orderDate, setOrderDate] = useState(todayStr);
  const [orderExpectedDelivery, setOrderExpectedDelivery] = useState(defaultDeliveryDate);
  const [orderStatus, setOrderStatus] = useState<FulfilmentStatus>("ordered");
  const [orderDeliveryNote, setOrderDeliveryNote] = useState("");

  // Update Form State
  const [updateOrderStatus, setUpdateOrderStatus] = useState<FulfilmentStatus>("ordered");
  const [updateOrderDeliveryDate, setUpdateOrderDeliveryDate] = useState("");
  const [updateOrderNote, setUpdateOrderNote] = useState("");

  // Loading & error
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Filtered orders
  const query = searchQuery.toLowerCase().trim();

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      // Search
      if (query) {
        const matchesQuery =
          o.description.toLowerCase().includes(query) ||
          o.vendor_name.toLowerCase().includes(query) ||
          o.projectCode.toLowerCase().includes(query) ||
          o.projectName.toLowerCase().includes(query);
        if (!matchesQuery) return false;
      }

      // Status
      if (statusFilter === "late_issue") {
        if (!o.isTrouble) return false;
      } else if (statusFilter !== "all" && o.fulfilment_status !== statusFilter) {
        return false;
      }

      // Kind
      if (kindFilter !== "all" && o.kind !== kindFilter) {
        return false;
      }

      // Project
      if (projectFilter !== "all" && o.project_id !== projectFilter) {
        return false;
      }

      return true;
    });
  }, [orders, query, statusFilter, kindFilter, projectFilter]);

  // Rate per unit and change against the last purchase in the same category and unit.
  const rates = useMemo(() => rateHistory(orders.map((o) => ({ ...o, quantity: o.quantity ?? null, unit: o.unit ?? null }))), [orders]);

  // Aggregate stats
  const totalOrdersCount = orders.length;
  const lateOrdersCount = orders.filter((o) => o.isTrouble).length;
  const inProgressCount = orders.filter(
    (o) => o.fulfilment_status === "in_progress" || o.fulfilment_status === "ordered"
  ).length;
  const totalCommittedPaise = orders
    .filter((o) => o.fulfilment_status !== "cancelled")
    .reduce((acc, o) => acc + rupeesToPaise(o.amount_excl_gst), 0);

  const countStatus = (st: string) => orders.filter((o) => o.fulfilment_status === st).length;
  const tabs = [
    { key: "all", label: "All", count: totalOrdersCount },
    { key: "late_issue", label: "Late or issue", count: lateOrdersCount },
    { key: "ordered", label: "Ordered", count: countStatus("ordered") },
    { key: "in_progress", label: "In progress", count: countStatus("in_progress") },
    { key: "partially_fulfilled", label: "Part delivered", count: countStatus("partially_fulfilled") },
    { key: "fulfilled", label: "Delivered", count: countStatus("fulfilled") },
    { key: "cancelled", label: "Cancelled", count: countStatus("cancelled") },
  ].filter((t) => t.count > 0 || t.key === "all" || t.key === "late_issue");
  const statusTone = (st: string) =>
    st === "fulfilled" ? "good" : st === "issue" ? "bad" : st === "in_progress" || st === "partially_fulfilled" ? "info" : "neutral";
  const filtersOn = searchQuery !== "" || statusFilter !== "all" || kindFilter !== "all" || projectFilter !== "all";

  // Handlers
  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!canManageOrders) return;
    setIsSubmitting(true);
    setActionError(null);

    const amountExcl = parseFloat(orderAmountExclGst);
    const gstAmt = parseFloat(orderGstAmount || "0");

    if (isNaN(amountExcl) || amountExcl < 0) {
      setActionError("Please enter a valid order amount");
      setIsSubmitting(false);
      return;
    }

    const res = await createVendorOrderAction({
      projectId: orderProjectId,
      categoryId: orderCategory,
      kind: orderKind,
      vendorName: orderVendorName.trim(),
      description: orderDesc.trim(),
      amountExclGst: amountExcl,
      gstAmount: isNaN(gstAmt) ? 0 : gstAmt,
      orderDate,
      expectedDeliveryDate: orderExpectedDelivery,
      fulfilmentStatus: orderStatus,
      deliveryNote: orderDeliveryNote.trim() || null,
      quantity: orderQty ? Number(orderQty) : null,
      unit: orderUnit.trim() || null,
    });

    setIsSubmitting(false);
    if (res.error) {
      setActionError(res.error);
    } else {
      setIsCreateModalOpen(false);
      setOrderVendorName("");
      setOrderDesc("");
      setOrderAmountExclGst("");
      setOrderGstAmount("0");
      setOrderQty("");
      setOrderUnit("");
      setOrderDeliveryNote("");
      router.refresh();
    }
  }

  function openUpdateModal(order: QueueOrderItem) {
    setSelectedOrderForUpdate(order);
    setUpdateOrderStatus(order.fulfilment_status);
    setUpdateOrderDeliveryDate(order.expected_delivery_date);
    setUpdateOrderNote(order.delivery_note || "");
    setActionError(null);
    setIsUpdateModalOpen(true);
  }

  async function handleUpdateOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrderForUpdate || !canManageOrders) return;
    setIsSubmitting(true);
    setActionError(null);

    const res = await updateVendorOrderStatusAction(
      selectedOrderForUpdate.id,
      selectedOrderForUpdate.project_id,
      updateOrderStatus,
      updateOrderDeliveryDate,
      updateOrderNote.trim() || null
    );

    setIsSubmitting(false);
    if (res.error) {
      setActionError(res.error);
    } else {
      setIsUpdateModalOpen(false);
      setSelectedOrderForUpdate(null);
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vendor orders"
        summary={
          totalOrdersCount === 0
            ? "No orders yet"
            : `${inProgressCount} open${lateOrdersCount ? ` · ${lateOrdersCount} late or with an issue` : ""} · ${formatPaise(totalCommittedPaise)} committed (ex-GST)`
        }
        action={
          canManageOrders && (
            <button onClick={() => setIsCreateModalOpen(true)} className="fab inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium cursor-pointer">
              <Plus className="w-4 h-4" />
              <span>New order</span>
            </button>
          )
        }
      />

      {actionError && (
        <div role="alert" className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-sm flex items-center justify-between gap-3">
          <span>{actionError}</span>
          <button onClick={() => setActionError(null)} aria-label="Dismiss" className="text-rose-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {totalOrdersCount > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <StatusTabs label="Filter by status" tabs={tabs} value={statusFilter} onChange={setStatusFilter} />
          <div className="flex flex-wrap gap-2 lg:ml-auto">
            <div className="relative flex-1 min-w-48 sm:w-64 sm:flex-none">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <label htmlFor="order-search" className="sr-only">Search orders</label>
              <input
                id="order-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search orders"
                className="w-full h-10 pl-9 pr-3 rounded-xl text-sm"
              />
            </div>
            <label htmlFor="order-kind" className="sr-only">Order type</label>
            <select id="order-kind" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} className="h-10 px-3 rounded-xl text-sm cursor-pointer">
              <option value="all">All types</option>
              <option value="material">Material</option>
              <option value="fabrication">Fabrication</option>
              <option value="subcontract">Subcontract</option>
              <option value="service">Service</option>
            </select>
            <label htmlFor="order-project" className="sr-only">Project</label>
            <select id="order-project" value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="h-10 px-3 rounded-xl text-sm cursor-pointer max-w-56">
              <option value="all">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className="glass-panel rounded-2xl overflow-hidden">
        {totalOrdersCount === 0 ? (
          <EmptyState
            icon={<ShoppingBag />}
            title="No orders yet"
            text="Orders placed with vendors show up here with their delivery dates and status."
            action={
              canManageOrders && (
                <button onClick={() => setIsCreateModalOpen(true)} className="inline-flex items-center gap-2 px-4 h-10 rounded-full bg-blue-600 text-white text-sm font-medium cursor-pointer">
                  <Plus className="w-4 h-4" />
                  <span>New order</span>
                </button>
              )
            }
          />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            title="No orders match these filters"
            action={
              filtersOn && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                    setKindFilter("all");
                    setProjectFilter("all");
                  }}
                  className="h-9 px-4 btn-spatial-glass text-xs cursor-pointer"
                >
                  Clear filters
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr>
                  <th className="py-3 px-5">Order</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Delivery</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-5 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((ord) => {
                  const statusLabel = FULFILMENT_STATUS_LABELS[ord.fulfilment_status]?.label || ord.fulfilment_status;
                  const totalPaise = rupeesToPaise(ord.amount_excl_gst) + rupeesToPaise(ord.gst_amount || 0);
                  const projectHref = `${baseHref}/projects/${ord.project_id}?tab=orders`;
                  return (
                    <tr key={ord.id} className="border-t border-[var(--line)]">
                      <td className="py-4 px-5 max-w-xs">
                        <div className="font-medium text-slate-900">{ord.description}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{ord.vendor_name}</div>
                      </td>
                      <td className="py-4 px-4">
                        <Link href={projectHref} className="text-slate-700 hover:underline">
                          {ord.projectName}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5">{ord.projectCode}</div>
                      </td>
                      <td className="py-4 px-4 text-slate-600">
                        <div>{ord.categoryName}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{ORDER_KIND_LABELS[ord.kind] || ord.kind}</div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap tabular-nums">
                        <div className={ord.isLate ? "text-rose-600" : "text-slate-600"}>{shortDate(ord.expected_delivery_date)}</div>
                        {ord.isLate && <div className="text-xs text-rose-600 mt-0.5">{ord.daysLate} {ord.daysLate === 1 ? "day" : "days"} late</div>}
                      </td>
                      <td className="py-4 px-4">
                        <StatusDot tone={statusTone(ord.fulfilment_status)}>{statusLabel}</StatusDot>
                        {ord.delivery_note && (
                          <div className="text-xs text-slate-500 mt-0.5 max-w-[180px] truncate" title={ord.delivery_note}>
                            {ord.delivery_note}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap tabular-nums">
                        <div className="font-medium text-slate-900">{formatPaise(totalPaise)}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{formatPaise(rupeesToPaise(ord.amount_excl_gst))} ex-GST</div>
                        {rates.get(ord.id) && (() => {
                          const r = rates.get(ord.id)!;
                          const up = (r.changePct ?? 0) > 0;
                          return (
                            <div className="text-xs mt-0.5 text-slate-500">
                              {formatPaise(r.ratePaise)}/{ord.unit}
                              {r.changePct !== null && Math.abs(r.changePct) >= 0.05 && (
                                <span className={up ? "text-rose-600" : "text-emerald-600"}> · {up ? "+" : ""}{r.changePct.toFixed(1)}% vs last</span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-1">
                          {canManageOrders && (
                            <button onClick={() => openUpdateModal(ord)} className="h-8 px-3 btn-spatial-glass text-xs cursor-pointer">
                              Update
                            </button>
                          )}
                          <Link href={projectHref} aria-label={`Open ${ord.projectName} orders`} title="Open in project" className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 hover:bg-[var(--hover)]">
                            <ChevronRight className="w-4 h-4" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE ORDER MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-amber-400" />
                  Create Vendor Order / Subcontract
                </h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <label className="text-[11px] font-medium text-slate-300 block mb-1">
                  Project *
                </label>
                <select
                  value={orderProjectId}
                  onChange={(e) => setOrderProjectId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-amber-400 focus:outline-none"
                  required
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    Cost Category *
                  </label>
                  <select
                    value={orderCategory}
                    onChange={(e) => setOrderCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-amber-400 focus:outline-none"
                    required
                  >
                    {categories
                      .filter((c) => c.is_active)
                      .map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    Order Kind *
                  </label>
                  <select
                    value={orderKind}
                    onChange={(e) => setOrderKind(e.target.value as OrderKind)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-amber-400 focus:outline-none"
                    required
                  >
                    <option value="material">Material PO</option>
                    <option value="fabrication">Fabrication Subcontract</option>
                    <option value="subcontract">Civil / Site Subcontract</option>
                    <option value="service">Engineering / Testing Service</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    Vendor / Contractor Name *
                  </label>
                  <input
                    type="text"
                    value={orderVendorName}
                    onChange={(e) => setOrderVendorName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-amber-400 focus:outline-none"
                    placeholder="e.g., Jindal Steel & Power Ltd"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    Order Description *
                  </label>
                  <input
                    type="text"
                    value={orderDesc}
                    onChange={(e) => setOrderDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-amber-400 focus:outline-none"
                    placeholder="e.g., ISMB 300 Beams - Lot 1 (45 MT)"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="po-qty" className="text-[11px] font-medium text-slate-300 block mb-1">
                    Quantity (for rate check)
                  </label>
                  <input
                    id="po-qty"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={orderQty}
                    onChange={(e) => setOrderQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="po-unit" className="text-[11px] font-medium text-slate-300 block mb-1">
                    Unit
                  </label>
                  <input
                    id="po-unit"
                    list="po-units"
                    maxLength={20}
                    value={orderUnit}
                    onChange={(e) => setOrderUnit(e.target.value)}
                    required={!!orderQty}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-amber-400 focus:outline-none"
                    placeholder="MT, kg, sq m, nos"
                  />
                  <datalist id="po-units">
                    {["MT", "kg", "sq m", "nos", "rmt", "lot"].map((u) => <option key={u} value={u} />)}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    Amount (₹ Ex-GST) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={orderAmountExclGst}
                    onChange={(e) => setOrderAmountExclGst(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono focus:border-amber-400 focus:outline-none"
                    placeholder="0.00"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    GST Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={orderGstAmount}
                    onChange={(e) => setOrderGstAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono focus:border-amber-400 focus:outline-none"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    Order Date *
                  </label>
                  <input
                    type="date"
                    value={orderDate}
                    onChange={(e) => setOrderDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono focus:border-amber-400 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-300 block mb-1">
                    Expected Delivery Date *
                  </label>
                  <input
                    type="date"
                    value={orderExpectedDelivery}
                    onChange={(e) => setOrderExpectedDelivery(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono focus:border-amber-400 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-300 block mb-1">
                  Fulfilment Status
                </label>
                <select
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value as FulfilmentStatus)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-amber-400 focus:outline-none"
                >
                  <option value="ordered">Ordered (PO Issued)</option>
                  <option value="in_progress">In Progress</option>
                  <option value="partially_fulfilled">Partially Fulfilled</option>
                  <option value="fulfilled">Fulfilled / Delivered</option>
                  <option value="issue">Delivery Issue / Delayed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-300 block mb-1">
                  Delivery Notes / Specs
                </label>
                <textarea
                  value={orderDeliveryNote}
                  onChange={(e) => setOrderDeliveryNote(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-amber-400 focus:outline-none"
                  placeholder="Dispatch location, mill certificates required, packaging terms..."
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-md shadow-blue-600/25"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creating Order...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Issue Vendor Order</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPDATE ORDER MODAL */}
      {isUpdateModalOpen && selectedOrderForUpdate && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-amber-400" />
                  Update Order Delivery
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 truncate max-w-xs">
                  {selectedOrderForUpdate.vendor_name} — {selectedOrderForUpdate.description}
                </p>
              </div>
              <button
                onClick={() => setIsUpdateModalOpen(false)}
                className="text-slate-400 hover:text-slate-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateOrder} className="p-5 space-y-4">
              <div>
                <label className="text-[11px] font-medium text-slate-300 block mb-1">
                  Fulfilment Status *
                </label>
                <select
                  value={updateOrderStatus}
                  onChange={(e) => setUpdateOrderStatus(e.target.value as FulfilmentStatus)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-amber-400 focus:outline-none"
                  required
                >
                  <option value="ordered">Ordered (PO Issued)</option>
                  <option value="in_progress">In Progress</option>
                  <option value="partially_fulfilled">Partially Fulfilled</option>
                  <option value="fulfilled">Fulfilled / Delivered</option>
                  <option value="issue">Delivery Issue / Delay</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-300 block mb-1">
                  Expected Delivery Date *
                </label>
                <input
                  type="date"
                  value={updateOrderDeliveryDate}
                  onChange={(e) => setUpdateOrderDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono focus:border-amber-400 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-300 block mb-1">
                  Status Remarks / Issue Reason
                </label>
                <textarea
                  value={updateOrderNote}
                  onChange={(e) => setUpdateOrderNote(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-amber-400 focus:outline-none"
                  placeholder="Explain dispatch status, delay reason, or partial quantities received..."
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsUpdateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Updating...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Update Delivery</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
