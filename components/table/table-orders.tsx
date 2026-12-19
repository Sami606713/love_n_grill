"use client";

import { useEffect, useState } from "react";
import type { Joined, View } from "@/components/table/table-app";
import type { ItemStatus, TableOrder } from "@/lib/table-types";
import { cn } from "@/lib/utils";

const ITEM_LABEL: Record<ItemStatus, string> = { queued: "In the queue", cooking: "Cooking", ready: "Ready", served: "Served" };
const ITEM_ICON: Record<ItemStatus, string> = { queued: "⏳", cooking: "🔥", ready: "✅", served: "🍽" };

const isStopped = (o: TableOrder) => o.status === "rejected" || o.status === "cancelled";
const isDone = (o: TableOrder) => o.status === "served" || o.status === "completed";

/** Ticks every second for the countdown. */
function useClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function TableOrders({ state, go }: { state: Joined; go: (v: View) => void }) {
  const now = useClock();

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

  const active = state.orders.filter((o) => !isStopped(o) && !isDone(o));
  const eaten = state.orders.some(isDone);

  return (
    <div className="px-4 pt-6">
      {active.length > 0 ? (
        <CountdownHero order={active[active.length - 1]} more={active.length - 1} now={now} />
      ) : eaten ? (
        <EnjoyCard go={go} paying={!!state.payment} />
      ) : null}

      <h2 className="mt-8 text-xs font-bold uppercase tracking-[0.25em] text-muted">Your orders</h2>
      <div className="mt-3 space-y-3">
        {state.orders.map((o) => (
          <OrderCard key={o.id} order={o} />
        ))}
      </div>

      {active.length > 0 && (
        <button onClick={() => go("menu")} className="mt-6 h-14 w-full rounded-btn border border-line font-bold uppercase tracking-wider">
          + Order more
        </button>
      )}
    </div>
  );
}

/* ───────────── Live countdown (like a delivery app) ───────────── */

function CountdownHero({ order, more, now }: { order: TableOrder; more: number; now: number }) {
  const arriveAt = new Date(order.createdAt).getTime() + (order.etaMinutes ?? 15) * 60_000;
  const left = Math.max(0, Math.floor((arriveAt - now) / 1000));
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const step = order.status === "placed" ? 0 : order.status === "ready" ? 2 : 1;
  const ready = order.status === "ready";
  const late = left === 0 && !ready;

  const title = ready ? "Ready! Coming to your table" : order.status === "placed" ? "Sent to the kitchen" : "Your food is being prepared";
  const clock = new Date(arriveAt).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit" });

  return (
    <section className={cn("relative overflow-hidden rounded-card border p-6 text-center", ready ? "border-ok bg-ok/10" : "border-accent/40 bg-surface")}>
      <div aria-hidden className={cn("pointer-events-none absolute -top-24 left-1/2 size-64 -translate-x-1/2 rounded-full blur-3xl", ready ? "bg-ok/20" : "bg-accent/20")} />
      <p className="relative text-sm font-semibold">{ready ? "🍽" : "🔥"} {title}</p>

      <div className="relative mt-4">
        {ready ? (
          <p className="font-display text-6xl text-ok">Arriving now</p>
        ) : late ? (
          <p className="font-display text-5xl">Just a few more minutes</p>
        ) : (
          <p className="font-display text-7xl tabular-nums tracking-tight" aria-live="off">
            {mm}:{ss}
          </p>
        )}
        {!ready && !late && <p className="mt-1 text-sm text-muted">Arriving around {clock}</p>}
      </div>

      <ol className="relative mt-6 grid grid-cols-3 gap-2 text-xs font-semibold">
        {["Accepted", "Cooking", "On its way"].map((s, i) => (
          <li key={s} className="grid gap-2">
            <span className={cn("h-1.5 rounded-full", i < step ? "bg-ok" : i === step ? "animate-pulse bg-accent" : "bg-line")} />
            <span className={i <= step ? "text-fg" : "text-muted"}>{s}</span>
          </li>
        ))}
      </ol>
      {more > 0 && <p className="relative mt-4 text-xs text-muted">+ {more} more order{more > 1 ? "s" : ""} on the way</p>}
    </section>
  );
}

/* ───────────── After the food is served ───────────── */

function EnjoyCard({ go, paying }: { go: (v: View) => void; paying: boolean }) {
  return (
    <section className="rounded-card border border-line bg-surface p-6 text-center">
      <p className="text-5xl" aria-hidden>😋</p>
      <h1 className="mt-3 text-4xl">Enjoy your meal!</h1>
      <p className="mt-1 text-muted">Want anything else? Just order, it comes straight to your table.</p>
      <div className="mt-6 grid gap-3">
        <button onClick={() => go("menu")} className="h-14 rounded-btn border border-line font-bold uppercase tracking-wider">
          + Order more
        </button>
        <button onClick={() => go("bill")} className="h-14 rounded-btn bg-accent font-bold uppercase tracking-wider text-on-accent">
          {paying ? "🧾 Payment in progress" : "🧾 I'm done · Get the bill"}
        </button>
      </div>
    </section>
  );
}

function OrderCard({ order }: { order: TableOrder }) {
  const stopped = isStopped(order);
  return (
    <article className={cn("rounded-card border bg-surface p-4", order.status === "ready" ? "border-ok" : stopped ? "border-danger" : "border-line")}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-widest text-muted">{order.code}</p>
        {stopped && <p className="text-sm font-semibold text-danger">Not accepted, please ask a waiter</p>}
      </div>
      <ul className="mt-3 space-y-2">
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
