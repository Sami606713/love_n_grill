"use client";

import { useEffect, useState } from "react";
import type { Joined, View } from "@/components/table/table-app";
import { formatPKR } from "@/lib/pricing";
import type { ItemStatus, TableOrder } from "@/lib/table-types";
import { cn } from "@/lib/utils";

const ITEM_LABEL: Record<ItemStatus, string> = { queued: "In the queue", cooking: "Cooking", ready: "Ready", served: "Served" };
const ITEM_ICON: Record<ItemStatus, string> = { queued: "⏳", cooking: "🔥", ready: "✅", served: "🍽" };

export function TableOrders({ state, go, onHelp }: { state: Joined; go: (v: View) => void; onHelp: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(id);
  }, []);

  const billTotal = state.orders.filter((o) => o.status !== "rejected" && o.status !== "cancelled").reduce((n, o) => n + o.total, 0);

  if (state.orders.length === 0) {
    return (
      <div className="px-5 pt-16 text-center">
        <p className="text-6xl" aria-hidden>🍽</p>
        <h1 className="mt-4 text-5xl">Nothing ordered yet</h1>
        <p className="mt-2 text-muted">When you send an order, you&apos;ll watch it cook right here.</p>
        <button onClick={() => go("menu")} className="mt-8 h-14 w-full rounded-btn bg-accent font-bold uppercase tracking-widest text-on-accent">
          Order food
        </button>
      </div>
    );
  }

  return (
    <div className="px-4 pt-6">
      <h1 className="text-5xl">My table</h1>
      <div className="mt-6 space-y-4">
        {state.orders.map((o) => (
          <OrderCard key={o.id} order={o} now={now} />
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between rounded-card border border-line bg-surface p-4">
        <span className="text-muted">Table total so far</span>
        <span className="font-display text-3xl">{formatPKR(billTotal)}</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button onClick={() => go("menu")} className="h-14 rounded-btn bg-accent font-bold uppercase tracking-wider text-on-accent">
          + Order more
        </button>
        <button onClick={onHelp} className="h-14 rounded-btn border border-line font-bold uppercase tracking-wider">
          🔔 Help / Bill
        </button>
      </div>
    </div>
  );
}

function OrderCard({ order, now }: { order: TableOrder; now: number }) {
  const stopped = order.status === "rejected" || order.status === "cancelled";
  const done = order.status === "served" || order.status === "completed";
  const total = order.items.reduce((n, i) => n + i.quantity, 0);
  const progress = order.items.reduce((n, i) => n + i.quantity * (i.status === "queued" ? (order.status === "placed" ? 0.05 : 0.15) : i.status === "cooking" ? 0.55 : 1), 0) / Math.max(total, 1);
  const readyAt = new Date(order.createdAt).getTime() + (order.etaMinutes ?? 15) * 60_000;
  const minsLeft = Math.max(0, Math.round((readyAt - now) / 60_000));

  const headline = stopped
    ? "Not accepted, please ask a waiter"
    : done
      ? "Served. Enjoy!"
      : order.status === "placed"
        ? "Waiting for the kitchen"
        : order.status === "ready"
          ? "Ready, coming to you!"
          : minsLeft > 0
            ? `At your table in ~${minsLeft} min`
            : "Any minute now";

  return (
    <article className={cn("rounded-card border bg-surface p-4", order.status === "ready" ? "border-ok" : stopped ? "border-danger" : "border-line")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted">{order.code}</p>
          <p className={cn("mt-1 font-display text-2xl leading-tight", order.status === "ready" && "text-ok", stopped && "text-danger")}>{headline}</p>
        </div>
        <p className="shrink-0 font-semibold">{formatPKR(order.total)}</p>
      </div>

      {!stopped && !done && (
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2 transition-[width] duration-700" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}

      <ul className="mt-4 space-y-2">
        {order.items.map((i) => (
          <li key={i.id} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold">
                {i.quantity}× {i.name}
              </p>
              {i.details && <p className="truncate text-sm text-muted">{i.details}</p>}
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-xs font-bold",
                i.status === "queued" && "bg-line text-muted",
                i.status === "cooking" && "bg-accent-2/20 text-accent-2",
                (i.status === "ready" || i.status === "served") && "bg-ok/15 text-ok",
              )}
            >
              {ITEM_ICON[i.status]} {stopped ? "Cancelled" : ITEM_LABEL[i.status]}
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}
