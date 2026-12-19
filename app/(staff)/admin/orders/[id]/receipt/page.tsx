import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PrintButton } from "@/components/staff/print-button";
import { requirePermission } from "@/lib/auth";
import { getSettings } from "@/lib/menu";
import { getOrderDetail } from "@/lib/orders-admin";
import { formatPKR } from "@/lib/pricing";

export const metadata: Metadata = { title: "Receipt · Love n' Grill", robots: { index: false } };

/** 80 mm receipt: prints on thermal receipt printers and normal printers alike. */
export default function ReceiptPage({ params }: PageProps<"/admin/orders/[id]/receipt">) {
  return (
    <Suspense fallback={null}>
      <Receipt params={params} />
    </Suspense>
  );
}

async function Receipt({ params }: { params: PageProps<"/admin/orders/[id]/receipt">["params"] }) {
  const { id } = await params;
  await requirePermission("orders.manage", `/admin/orders/${id}/receipt`);
  const [order, s] = await Promise.all([getOrderDetail(id), getSettings()]);
  if (!order) notFound();
  const when = new Date(order.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
  const cancelled = order.status === "cancelled" || order.status === "rejected";

  return (
    <div className="min-h-svh bg-[#e9e2d8] py-8 print:bg-white print:py-0">
      <style>{`@page { size: 80mm auto; margin: 4mm; } @media print { [data-brand] { background: white !important; } }`}</style>
      <div className="mx-auto mb-4 flex w-[80mm] justify-end print:hidden">
        <PrintButton />
      </div>
      <article className="mx-auto w-[80mm] bg-white p-[5mm] font-mono text-[11px] leading-snug text-black shadow print:shadow-none">
        <header className="text-center">
          <p className="text-[15px] font-bold">LOVE N&apos; GRILL</p>
          <p>Love n&apos; Brew inside</p>
          <p>{s.address}</p>
          <p>{s.phone}</p>
        </header>
        <hr className="my-2 border-dashed border-black" />
        <p className="flex justify-between font-bold">
          <span>{order.code}</span>
          <span>{order.type === "dine_in" ? order.who : order.type === "takeaway" ? "TAKEAWAY" : "DELIVERY"}</span>
        </p>
        <p>{when}</p>
        {order.type !== "dine_in" && <p>{order.who}{order.phone ? ` · ${order.phone}` : ""}</p>}
        {order.address && <p>{order.address}</p>}
        {cancelled && <p className="mt-1 text-center font-bold">*** CANCELLED ***</p>}
        <hr className="my-2 border-dashed border-black" />
        <table className="w-full">
          <tbody>
            {order.lines.map((l) => (
              <tr key={l.id} className="align-top">
                <td className="pr-1">{l.quantity}x</td>
                <td className="w-full">
                  {l.name}
                  {l.details && <div className="text-[10px]">{l.details}</div>}
                </td>
                <td className="whitespace-nowrap pl-1 text-right">{l.lineTotal.toLocaleString("en-PK")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <hr className="my-2 border-dashed border-black" />
        <p className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatPKR(order.subtotal)}</span>
        </p>
        {order.deliveryFee > 0 && (
          <p className="flex justify-between">
            <span>Delivery</span>
            <span>{formatPKR(order.deliveryFee)}</span>
          </p>
        )}
        {order.tax > 0 && (
          <p className="flex justify-between">
            <span>Tax</span>
            <span>{formatPKR(order.tax)}</span>
          </p>
        )}
        <p className="mt-1 flex justify-between text-[14px] font-bold">
          <span>TOTAL</span>
          <span>{formatPKR(order.total)}</span>
        </p>
        <p className="mt-1">
          {order.paymentStatus === "paid" ? "PAID" : "UNPAID"} · {order.paymentMethod.toUpperCase()}
        </p>
        <hr className="my-2 border-dashed border-black" />
        <footer className="text-center">
          <p>Thank you! Come hungry again.</p>
          <p>{s.hours}</p>
        </footer>
      </article>
    </div>
  );
}
