import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { AutoPrint } from "@/components/staff/auto-print";
import { PrintButton } from "@/components/staff/print-button";
import { Receipt } from "@/components/staff/receipt";
import { requirePermission } from "@/lib/auth";
import { getPaymentReceipt } from "@/lib/billing";
import { getSettings } from "@/lib/menu";
import { PAYMENT_LABEL } from "@/lib/payment-methods";

export const metadata: Metadata = { title: "Table receipt · Love n' Grill", robots: { index: false } };

export default function PaymentReceiptPage({ params, searchParams }: PageProps<"/counter/receipt/[id]">) {
  return (
    <Suspense fallback={null}>
      <PaymentReceipt params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PaymentReceipt({ params, searchParams }: Pick<PageProps<"/counter/receipt/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const auto = (await searchParams).auto === "1";
  await requirePermission("payments.confirm", `/counter/receipt/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();
  const [r, s] = await Promise.all([getPaymentReceipt(id), getSettings()]);
  if (!r) notFound();
  const p = r.payment;
  const when = (p.paidAt ?? p.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });

  return (
    <div className="min-h-svh bg-[#e9e2d8] py-8 print:bg-white print:py-0">
      {auto && <AutoPrint />}
      <div className="mx-auto mb-4 flex w-[80mm] justify-end print:hidden">
        <PrintButton />
      </div>
      <Receipt
        s={s}
        heading={[`R-${p.number}`, `TABLE ${r.table}`]}
        info={[when, `Orders ${r.orderCodes.join(", ")}`]}
        banner={p.status === "paid" ? undefined : "NOT PAID"}
        lines={r.lines}
        subtotal={p.subtotal}
        tax={p.tax}
        total={p.amount}
        status={`${p.status === "paid" ? "PAID" : "UNPAID"} · ${PAYMENT_LABEL[p.method].toUpperCase()}${p.providerRef ? ` · ${p.providerRef}` : ""}`}
      />
    </div>
  );
}
