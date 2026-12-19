"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  acceptOrder,
  getKitchenBoard,
  handOver,
  markAllReady,
  rejectOrder,
  resolveRequest,
  setItemAvailability,
  setItemStatus,
  type KitchenBoard as Board,
  type KitchenOrder,
} from "@/app/actions/kitchen";
import { closeVisit } from "@/app/actions/admin";
import { confirmPayment } from "@/app/actions/bill";
import type { Permission } from "@/lib/permissions";
import type { ItemStatus } from "@/lib/table-types";
import { useLive } from "@/lib/use-live";
import { cn } from "@/lib/utils";

const REQUEST_LABEL: Record<string, string> = {
  waiter: "🔔 Call waiter",
  water: "💧 Water",
  tissues: "🧻 Tissues",
  bill: "🧾 Bill please",
  security: "⚠️ Wrong table code ×5",
};

const NEXT_ITEM: Record<ItemStatus, ItemStatus> = { queued: "cooking", cooking: "ready", ready: "cooking", served: "served" };

/** Short beep made in the browser, no sound files needed. */
function beep(ctx: AudioContext | null, times = 2) {
  if (!ctx) return;
  for (let i = 0; i < times; i++) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.25);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i * 0.25 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.25 + 0.18);
    o.connect(g).connect(ctx.destination);
    o.start(ctx.currentTime + i * 0.25);
    o.stop(ctx.currentTime + i * 0.25 + 0.2);
  }
}

type Can = (p: Permission) => boolean;

export function KitchenBoard({ initial }: { initial: Board }) {
  const [board, setBoard] = useState(initial);
  const can: Can = (p) => board.me.permissions.includes(p);
  const [station, setStation] = useState<string>("all");
  const [now, setNow] = useState(() => Date.now());
  const [soundOn, setSoundOn] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const seen = useRef(new Set([...initial.orders.map((o) => o.id), ...initial.requests.map((r) => `r${r.id}`), ...initial.payments.map((p) => `r${p.id}`)]));
  const loading = useRef(false);
  const again = useRef(false);

  const refetch = useCallback(async () => {
    // Collapse bursts of updates into one fetch at a time.
    if (loading.current) {
      again.current = true;
      return;
    }
    loading.current = true;
    try {
      do {
        again.current = false;
        const next = await getKitchenBoard();
        const fresh = [...next.orders.map((o) => o.id), ...next.requests.map((r) => `r${r.id}`), ...next.payments.map((p) => `r${p.id}`)].filter((id) => !seen.current.has(id));
        fresh.forEach((id) => seen.current.add(id));
        if (fresh.length) beep(audio.current, fresh.some((id) => id.startsWith("r")) ? 1 : 3);
        setBoard(next);
      } while (again.current);
    } finally {
      loading.current = false;
    }
  }, []);

  const connected = useLive("/api/live/kitchen", refetch);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const enableSound = () => {
    audio.current ??= new AudioContext();
    void audio.current.resume();
    beep(audio.current, 1);
    setSoundOn(true);
  };

  const filtered = useMemo(() => {
    if (station === "all") return board.orders;
    return board.orders
      .map((o) => ({ ...o, items: o.items.filter((i) => i.station === station) }))
      .filter((o) => o.items.length > 0);
  }, [board.orders, station]);

  const columns = [
    { key: "new", title: "New", dot: "bg-accent", orders: filtered.filter((o) => o.status === "placed") },
    { key: "cooking", title: "Cooking", dot: "bg-accent-2", orders: filtered.filter((o) => o.status === "accepted" || o.status === "preparing") },
    { key: "ready", title: "Ready", dot: "bg-ok", orders: filtered.filter((o) => o.status === "ready" || o.status === "out_for_delivery") },
  ];

  return (
    <div className="flex flex-1 flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 md:px-6">
        {[{ slug: "all", name: "All" }, ...board.stations].map((s) => (
          <button
            key={s.slug}
            onClick={() => setStation(s.slug)}
            className={cn(
              "h-10 rounded-full px-4 text-sm font-semibold",
              station === s.slug ? "bg-fg text-bg" : "border border-line text-muted hover:border-fg/30 hover:text-fg",
            )}
          >
            {s.name}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className={cn("flex items-center gap-2", connected ? "text-ok" : "text-danger")}>
            <span className={cn("size-2.5 rounded-full", connected ? "bg-ok" : "animate-pulse bg-danger")} />
            {connected ? "Live" : "Reconnecting…"}
          </span>
          {!soundOn && (
            <button onClick={enableSound} className="h-10 animate-pulse rounded-full bg-accent-2 px-4 text-sm font-semibold text-on-accent">
              🔊 Tap to enable sound
            </button>
          )}
        </div>
      </div>

      {/* Service requests */}
      {(board.payments.length > 0 || (can("service.resolve") && board.requests.length > 0)) && (
        <div className="flex flex-wrap gap-2 border-b border-line bg-accent/10 px-4 py-3 md:px-6">
          {board.payments.map((p) => (
            <PaymentChip key={p.id} p={p} now={now} />
          ))}
          {can("service.resolve") && board.requests.map((r) => (
            <RequestChip key={r.id} r={r} now={now} canClose={can("tables.close")} />
          ))}
        </div>
      )}

      {/* Tables in use: free one when the group leaves */}
      {can("tables.close") && board.openTables.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5 md:px-6">
          <span className="mr-1 text-xs font-bold uppercase tracking-widest text-muted">Tables in use</span>
          {board.openTables.map((t) => (
            <OpenTableChip key={t.tableId} t={t} now={now} />
          ))}
        </div>
      )}

      {/* Columns */}
      <div className="grid flex-1 gap-4 p-4 md:grid-cols-3 md:p-6">
        {columns.map((c) => (
          <section key={c.key} className="flex min-h-64 flex-col rounded-card border border-line bg-surface/70">
            <h2 className="flex items-center gap-2.5 border-b border-line px-4 py-3 text-base">
              <span className={cn("size-2.5 rounded-full", c.dot)} />
              {c.title}
              <span className="ml-auto grid min-w-7 place-items-center rounded-full bg-fg/8 px-2 py-0.5 text-sm font-semibold">{c.orders.length}</span>
            </h2>
            <div className="flex flex-1 flex-col gap-3 p-3">
              {c.orders.length === 0 && <p className="py-10 text-center text-sm text-muted">Nothing here</p>}
              {c.orders.map((o) => (
                <OrderTicket key={o.id} order={o} now={now} can={can} />
              ))}
            </div>
          </section>
        ))}
      </div>

      {can("menu.soldout") && <SoldOutBar soldOut={board.soldOut} menu={board.menu} />}
    </div>
  );
}

function elapsed(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function OrderTicket({ order, now, can }: { order: KitchenOrder; now: number; can: Can }) {
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const age = now - new Date(order.createdAt).getTime();
  const eta = (order.etaMinutes ?? 15) * 60_000;
  const tone = age > eta ? "late" : age > eta * 0.75 ? "warn" : "ok";
  const typeBadge = order.type === "dine_in" ? "🍽 Dine-in" : order.type === "takeaway" ? "🛍 Takeaway" : "🛵 Delivery";

  return (
    <article
      className={cn(
        "rounded-card border-2 bg-raised p-4 transition-colors",
        order.status === "placed" && "border-accent shadow-card",
        order.status !== "placed" && tone === "late" && "border-danger",
        order.status !== "placed" && tone !== "late" && "border-line",
        pending && "opacity-60",
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xl font-bold leading-tight">{order.label}</p>
          <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-muted">
            {typeBadge} · {order.code}
          </p>
        </div>
        <span
          className={cn(
            "rounded-md px-2 py-1 font-mono text-lg font-bold",
            tone === "ok" && "bg-ok/15 text-ok",
            tone === "warn" && "bg-accent-2/20 text-accent-2",
            tone === "late" && "animate-pulse bg-danger/20 text-danger",
          )}
        >
          {elapsed(age)}
          {tone === "late" && " LATE"}
        </span>
      </header>

      {order.notes && <p className="mt-3 rounded-md bg-accent-2/15 p-2 text-sm font-semibold text-accent-2">📝 {order.notes}</p>}

      <ul className="mt-3 space-y-1.5">
        {order.items.map((i) => {
          const tappable = can("orders.cook") && (order.status === "accepted" || order.status === "preparing" || order.status === "ready");
          return (
            <li key={i.id}>
              <button
                disabled={!tappable || pending}
                onClick={() => start(() => setItemStatus(i.id, NEXT_ITEM[i.status]))}
                className={cn(
                  "flex w-full items-start gap-3 rounded-md px-2 py-2 text-left",
                  tappable && "hover:bg-fg/5",
                  i.status === "ready" && "opacity-60",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 grid size-6 shrink-0 place-items-center rounded border-2 text-xs font-bold",
                    i.status === "queued" && "border-line",
                    i.status === "cooking" && "border-accent-2 bg-accent-2/20 text-accent-2",
                    (i.status === "ready" || i.status === "served") && "border-ok bg-ok text-on-accent",
                  )}
                >
                  {i.status === "cooking" ? "🔥" : i.status === "ready" || i.status === "served" ? "✓" : ""}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("text-lg font-bold", i.status === "ready" && "line-through")}>
                    {i.quantity}× {i.name}
                  </span>
                  {i.details && <span className="block text-sm text-muted">{i.details}</span>}
                  {i.note && <span className="block text-sm font-semibold text-danger">⚠ {i.note}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {error && <p className="mt-2 text-sm text-danger">{error}</p>}

      <footer className="mt-4 flex flex-wrap gap-2">
        {order.status === "placed" && !can("orders.accept") && <p className="text-sm text-muted">Waiting for the kitchen to accept</p>}
        {order.status === "placed" &&
          can("orders.accept") &&
          (rejecting ? (
            <div className="w-full space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {["Item finished", "Kitchen closing", "Too busy", "Duplicate order"].map((r) => (
                  <button key={r} onClick={() => setReason(r)} className={cn("rounded-full border px-3 py-1 text-xs", reason === r ? "border-danger text-danger" : "border-line text-muted")}>
                    {r}
                  </button>
                ))}
              </div>
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" className="h-11 w-full rounded-md border border-line bg-bg px-3" />
              <div className="flex gap-2">
                <button
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await rejectOrder(order.id, reason);
                      if (r?.error) setError(r.error);
                    })
                  }
                  className="h-12 flex-1 rounded-md bg-danger font-bold uppercase tracking-wider text-white"
                >
                  Reject order
                </button>
                <button onClick={() => setRejecting(false)} className="h-12 rounded-md border border-line px-4">
                  Back
                </button>
              </div>
            </div>
          ) : (
            <>
              <button disabled={pending} onClick={() => start(() => acceptOrder(order.id))} className="h-14 flex-1 rounded-md bg-accent text-lg font-bold uppercase tracking-wider text-on-accent">
                Accept
              </button>
              <button disabled={pending} onClick={() => setRejecting(true)} className="h-14 rounded-md border border-line px-4 font-semibold text-muted hover:border-danger hover:text-danger">
                ✕
              </button>
            </>
          ))}
        {can("orders.cook") && (order.status === "accepted" || order.status === "preparing") && (
          <button disabled={pending} onClick={() => start(() => markAllReady(order.id))} className="h-14 flex-1 rounded-md bg-ok text-lg font-bold uppercase tracking-wider text-on-accent">
            All ready
          </button>
        )}
        {can("orders.handover") && order.status === "ready" && (
          <button disabled={pending} onClick={() => start(() => handOver(order.id))} className="h-14 flex-1 rounded-md bg-fg text-lg font-bold uppercase tracking-wider text-bg">
            {order.type === "dine_in" ? "Served" : order.type === "takeaway" ? "Picked up" : "Out for delivery"}
          </button>
        )}
        {can("orders.handover") && order.status === "out_for_delivery" && (
          <button disabled={pending} onClick={() => start(() => handOver(order.id))} className="h-14 flex-1 rounded-md bg-fg text-lg font-bold uppercase tracking-wider text-bg">
            Delivered
          </button>
        )}
      </footer>
    </article>
  );
}

function RequestChip({ r, now, canClose }: { r: Board["requests"][number]; now: number; canClose: boolean }) {
  const [pending, start] = useTransition();
  const mins = Math.floor((now - new Date(r.createdAt).getTime()) / 60_000);
  return (
    <div className={cn("flex items-center gap-3 rounded-md border bg-raised py-2 pl-4 pr-2", r.kind === "security" || mins >= 3 ? "border-danger" : "border-accent/50")}>
      <span className="font-bold">Table {r.table}</span>
      <span className="font-semibold">{REQUEST_LABEL[r.kind] ?? r.kind}</span>
      <span className={cn("text-sm", mins >= 3 ? "font-bold text-danger" : "text-muted")}>{mins < 1 ? "now" : `${mins}m`}</span>
      <button disabled={pending} onClick={() => start(() => resolveRequest(r.id))} className="h-10 rounded-md bg-ok px-3 text-sm font-bold uppercase text-on-accent">
        Done
      </button>
      {r.kind === "bill" && canClose && <CloseVisitButton tableId={r.tableId} />}
    </div>
  );
}

/** A table wants to pay a waiter: go collect, then tap Received (prints the receipt at the counter). */
function PaymentChip({ p, now }: { p: Board["payments"][number]; now: number }) {
  const [pending, start] = useTransition();
  const mins = Math.floor((now - new Date(p.createdAt).getTime()) / 60_000);
  return (
    <div className={cn("flex items-center gap-3 rounded-md border bg-raised py-2 pl-4 pr-2", mins >= 3 ? "border-danger" : "border-ok/60")}>
      <span className="font-bold">Table {p.table}</span>
      <span className="font-semibold">{p.method === "cash" ? "💵 Pay cash" : "💳 Pay by card"} · Rs {p.amount.toLocaleString("en-PK")}</span>
      <span className={cn("text-sm", mins >= 3 ? "font-bold text-danger" : "text-muted")}>{mins < 1 ? "now" : `${mins}m`}</span>
      <button disabled={pending} onClick={() => start(async () => void (await confirmPayment(p.id)))} className="h-10 rounded-md bg-ok px-3 text-sm font-bold uppercase text-on-accent">
        Received
      </button>
    </div>
  );
}

function OpenTableChip({ t, now }: { t: Board["openTables"][number]; now: number }) {
  const [pending, start] = useTransition();
  const [sure, setSure] = useState(false);
  const mins = Math.max(0, Math.floor((now - new Date(t.since).getTime()) / 60_000));
  const age = mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
  return (
    <span className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-3 pr-1 text-sm">
      <b>T{t.table}</b>
      <span className="text-muted">{age}</span>
      {sure ? (
        <button disabled={pending} onClick={() => start(() => closeVisit(t.tableId))} className="h-8 rounded-full bg-fg px-3 text-xs font-bold text-bg">
          Sure? Free it
        </button>
      ) : (
        <button onClick={() => setSure(true)} className="h-8 rounded-full border border-line px-3 text-xs font-semibold hover:border-fg/40">
          Table free
        </button>
      )}
    </span>
  );
}

/** After the bill is paid: end the visit so the next scan starts fresh. Two taps to avoid mistakes. */
function CloseVisitButton({ tableId }: { tableId: number }) {
  const [pending, start] = useTransition();
  const [sure, setSure] = useState(false);
  return sure ? (
    <button disabled={pending} onClick={() => start(() => closeVisit(tableId))} className="h-10 rounded-md bg-danger px-3 text-sm font-bold uppercase text-white">
      Paid? Close visit
    </button>
  ) : (
    <button onClick={() => setSure(true)} className="h-10 rounded-md border border-line px-3 text-sm font-semibold">
      Close visit…
    </button>
  );
}

function SoldOutBar({ soldOut, menu }: { soldOut: Board["soldOut"]; menu: Board["menu"] }) {
  const [pending, start] = useTransition();
  const [query, setQuery] = useState("");
  const matches = query.trim().length >= 2 ? menu.filter((m) => m.name.toLowerCase().includes(query.toLowerCase()) && !soldOut.some((s) => s.id === m.id)).slice(0, 6) : [];

  return (
    <footer className="sticky bottom-0 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur md:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-bold uppercase tracking-widest text-danger">Sold out</span>
        {soldOut.length === 0 && <span className="text-sm text-muted">Nothing. Everything is available.</span>}
        {soldOut.map((s) => (
          <button
            key={s.id}
            disabled={pending}
            onClick={() => start(() => setItemAvailability(s.id, true))}
            className="flex h-10 items-center gap-2 rounded-full bg-danger/15 px-4 text-sm font-semibold text-danger hover:bg-danger/25"
            title="Tap to make available again"
          >
            {s.name} ✕
          </button>
        ))}
        <div className="relative ml-auto">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="+ Mark an item sold out…" className="h-10 w-64 rounded-full border border-line bg-surface px-4 text-sm focus:border-accent focus:outline-none" />
          {matches.length > 0 && (
            <ul className="absolute bottom-12 right-0 w-72 overflow-hidden rounded-card border border-line bg-raised shadow-pop">
              {matches.map((m) => (
                <li key={m.id}>
                  <button
                    onClick={() =>
                      start(async () => {
                        await setItemAvailability(m.id, false);
                        setQuery("");
                      })
                    }
                    className="w-full px-4 py-3 text-left text-sm hover:bg-fg/5"
                  >
                    {m.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </footer>
  );
}
