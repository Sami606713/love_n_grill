"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getOrderStatus } from "@/app/actions/orders";
import { useLive } from "@/lib/use-live";
import { buttonStyles } from "@/components/ui/button";
import { CheckIcon, PhoneIcon, WhatsAppIcon } from "@/components/ui/icons";
import { formatPKR } from "@/lib/pricing";
import { useBrand } from "@/components/brand-context";
import { href } from "@/lib/brand";
import { cn } from "@/lib/utils";

type Status =
  | "placed" | "accepted" | "preparing" | "ready" | "served" | "picked_up"
  | "out_for_delivery" | "completed" | "rejected" | "cancelled";

type Props = {
  orderId: string;
  code: string;
  type: "dine_in" | "takeaway" | "delivery";
  initialStatus: Status;
  etaMinutes: number | null;
  createdAt: string;
  customerName: string;
  address: string | null;
  paymentMethod: string;
  items: { id: number; name: string; quantity: number; details: string; note: string | null; lineTotal: number }[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  phone: string;
  whatsapp: string;
};

const stagesFor = (type: Props["type"], brewing: boolean): { status: Status; label: string; hint: string }[] => [
  { status: "placed", label: "Order received", hint: "We've got your order" },
  { status: "accepted", label: "Kitchen accepted", hint: "Your order is in the queue" },
  brewing
    ? { status: "preparing", label: "Being made", hint: "Brewing and scooping right now" }
    : { status: "preparing", label: "On the grill", hint: "Being cooked fresh right now" },
  type === "delivery"
    ? { status: "out_for_delivery", label: "Out for delivery", hint: "Our rider is on the way" }
    : { status: "ready", label: "Ready for pickup", hint: "Come and get it while it's hot" },
  type === "delivery"
    ? { status: "completed", label: "Delivered", hint: "Enjoy your meal" }
    : { status: "picked_up", label: "Picked up", hint: "Enjoy your meal" },
];

/** Where each status sits in the stage list. */
const rank: Record<Status, number> = {
  placed: 0, accepted: 1, preparing: 2, ready: 3, out_for_delivery: 3,
  served: 4, picked_up: 4, completed: 4, rejected: -1, cancelled: -1,
};

export function OrderTracker(props: Props) {
  const brand = useBrand();
  const [status, setStatus] = useState<Status>(props.initialStatus);
  const [eta, setEta] = useState(props.etaMinutes);
  const [now, setNow] = useState(() => Date.now());
  const stages = stagesFor(props.type, brand.id === "brew");
  const current = rank[status];
  const finished = current >= 3;
  const stopped = current < 0;

  // Live: the server pushes a nudge the moment the kitchen changes this order.
  useLive(finished || stopped ? null : `/api/live/order/${props.orderId}`, async () => {
    const s = await getOrderStatus(props.orderId);
    if (s) {
      setStatus(s.status);
      setEta(s.etaMinutes);
    }
  });

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const readyAt = eta ? new Date(props.createdAt).getTime() + eta * 60_000 : null;
  const minutesLeft = readyAt ? Math.max(0, Math.round((readyAt - now) / 60_000)) : null;
  const readyClock = readyAt ? new Date(readyAt).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit" }) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      <section className="relative overflow-hidden rounded-card border border-line bg-surface p-6 md:p-10">
        <div aria-hidden className="absolute -right-20 -top-20 size-72 rounded-full bg-accent/15 blur-3xl" />
        <p className="eyebrow">Order {props.code}</p>

        {stopped ? (
          <>
            <h1 className="mt-3 text-5xl">Order {status === "rejected" ? "not accepted" : "cancelled"}</h1>
            <p className="mt-3 text-muted">Sorry, {props.customerName}. Please call us and we&apos;ll sort it out.</p>
          </>
        ) : (
          <>
            <h1 className="mt-3 text-5xl md:text-6xl">
              {finished ? stages[Math.min(current, 4)].label : stages[current].label}
            </h1>
            {!finished && minutesLeft != null && (
              <p className="mt-4 text-lg text-muted">
                Estimated {props.type === "delivery" ? "arrival" : "ready"} in{" "}
                <span className="font-display text-3xl text-accent">{minutesLeft > 0 ? `~${minutesLeft} min` : "any minute"}</span>
                {readyClock && <span className="ml-2 text-sm">({readyClock})</span>}
              </p>
            )}

            <ol className="relative mt-10 space-y-0">
              {stages.map((s, i) => {
                const done = i < current || (finished && i <= current);
                const active = i === current && !finished;
                return (
                  <li key={s.status} className="relative flex gap-5 pb-8 last:pb-0">
                    {i < stages.length - 1 && (
                      <span aria-hidden className={cn("absolute left-[15px] top-9 h-[calc(100%-2.25rem)] w-0.5", i < current ? "bg-accent" : "bg-line")} />
                    )}
                    <span
                      className={cn(
                        "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 transition-all",
                        done && "border-accent bg-accent text-on-accent",
                        active && "border-accent bg-bg animate-pulse-ring",
                        !done && !active && "border-line bg-bg",
                      )}
                    >
                      {done ? <CheckIcon width={16} height={16} /> : active ? <span className="size-2.5 rounded-full bg-accent" /> : null}
                    </span>
                    <div className="-mt-0.5">
                      <p className={cn("text-lg font-bold", !done && !active && "text-muted/70")}>{s.label}</p>
                      <p className="text-sm text-muted">{active ? s.hint : done ? "Done" : "Waiting"}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
            {!finished && <p className="mt-8 text-xs text-muted">This page updates live. Keep it open.</p>}
          </>
        )}

        <div className="mt-8 flex flex-wrap gap-3 border-t border-line pt-6">
          <a href={`tel:${props.phone.replace(/\s/g, "")}`} className={buttonStyles({ variant: "soft", size: "sm" })}>
            <PhoneIcon width={16} height={16} /> Call restaurant
          </a>
          <a
            href={`https://wa.me/${props.whatsapp}?text=${encodeURIComponent(`Hi, about my order ${props.code}`)}`}
            target="_blank"
            rel="noreferrer"
            className={buttonStyles({ variant: "soft", size: "sm" })}
          >
            <WhatsAppIcon width={16} height={16} /> WhatsApp us
          </a>
        </div>
      </section>

      <aside className="h-fit rounded-card border border-line bg-surface p-6">
        <p className="font-display text-2xl">Your order</p>
        <p className="mt-1 text-sm text-muted">
          {props.type === "delivery" ? `Delivery to ${props.address}` : "Takeaway from Pandak"} · {props.paymentMethod.replace(/^\w/, (c) => c.toUpperCase())}
        </p>
        <ul className="mt-4 divide-y divide-line/60">
          {props.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 py-3">
              <div>
                <p className="font-semibold"><span className="text-accent">{i.quantity}×</span> {i.name}</p>
                {i.details && <p className="text-sm text-muted">{i.details}</p>}
                {i.note && <p className="text-sm italic text-muted/80">&ldquo;{i.note}&rdquo;</p>}
              </div>
              <p className="shrink-0">{formatPKR(i.lineTotal)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
          <div className="flex justify-between text-muted"><dt>Subtotal</dt><dd>{formatPKR(props.subtotal)}</dd></div>
          {props.deliveryFee > 0 && <div className="flex justify-between text-muted"><dt>Delivery</dt><dd>{formatPKR(props.deliveryFee)}</dd></div>}
          {props.tax > 0 && <div className="flex justify-between text-muted"><dt>Tax</dt><dd>{formatPKR(props.tax)}</dd></div>}
          <div className="flex justify-between pt-1 text-lg font-bold"><dt>Total</dt><dd className="text-accent">{formatPKR(props.total)}</dd></div>
        </dl>
        <Link href={href(brand.id, "/menu")} className={buttonStyles({ variant: "outline", className: "mt-6 w-full" })}>
          Order something else
        </Link>
      </aside>
    </div>
  );
}
