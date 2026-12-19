import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PrintButton } from "@/components/staff/print-button";
import { Receipt } from "@/components/staff/receipt";
import { requirePermission } from "@/lib/auth";
import { getSettings } from "@/lib/menu";
import { getOrderDetail } from "@/lib/orders-admin";

export const metadata: Metadata = { title: "Receipt · Love n' Grill", robots: { index: false } };

export default function ReceiptPage({ params }: PageProps<"/admin/orders/[id]/receipt">) {
  return (
    <Suspense fallback={null}>
      <OrderReceipt params={params} />
    </Suspense>
  );
}

async function OrderReceipt({ params }: { params: PageProps<"/admin/orders/[id]/receipt">["params"] }) {
  const { id } = await params;
  await requirePermission("orders.manage", `/admin/orders/${id}/receipt`);
  const [order, s] = await Promise.all([getOrderDetail(id), getSettings()]);
  if (!order) notFound();
  const when = new Date(order.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
  const cancelled = order.status === "cancelled" || order.status === "rejected";

  return (
    <div className="min-h-svh bg-[#e9e2d8] py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex w-[80mm] justify-end print:hidden">
        <PrintButton />
      </div>
      <Receipt
        s={s}
        heading={[order.code, order.type === "dine_in" ? order.who : order.type === "takeaway" ? "TAKEAWAY" : "DELIVERY"]}
        info={[when, ...(order.type !== "dine_in" ? [`${order.who}${order.phone ? ` · ${order.phone}` : ""}`] : []), ...(order.address ? [order.address] : [])]}
        banner={cancelled ? "CANCELLED" : undefined}
        lines={order.lines.map((l) => ({ ...l, key: l.id }))}
        subtotal={order.subtotal}
        deliveryFee={order.deliveryFee}
        tax={order.tax}
        total={order.total}
        status={`${order.paymentStatus === "paid" ? "PAID" : "UNPAID"} · ${order.paymentMethod.toUpperCase()}`}
      />
    </div>
  );
}
