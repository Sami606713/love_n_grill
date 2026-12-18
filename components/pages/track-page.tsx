import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderTracker } from "@/components/order/order-tracker";
import { getSettings } from "@/lib/menu";
import { getOrder, orderCode } from "@/lib/orders";

export function TrackPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto max-w-5xl px-5 pb-24 pt-28 md:px-10 md:pt-32">
      <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-card bg-surface" />}>
        <TrackContent params={params} />
      </Suspense>
    </div>
  );
}

async function TrackContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order, settings] = await Promise.all([getOrder(id), getSettings()]);
  if (!order) notFound();

  return (
    <OrderTracker
      orderId={order.id}
      code={orderCode(order.number)}
      type={order.type}
      initialStatus={order.status}
      etaMinutes={order.etaMinutes}
      createdAt={order.createdAt.toISOString()}
      customerName={order.customerName}
      address={order.address}
      paymentMethod={order.paymentMethod}
      items={order.items.map((i) => ({
        id: i.id,
        name: i.name,
        quantity: i.quantity,
        details: [i.variantLabel, ...i.modifiers.map((m) => m.label)].filter(Boolean).join(" · "),
        note: i.note,
        lineTotal: i.lineTotal,
      }))}
      subtotal={order.subtotal}
      deliveryFee={order.deliveryFee}
      tax={order.tax}
      total={order.total}
      phone={settings.phone}
      whatsapp={settings.whatsapp}
    />
  );
}
