"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addToTableCart, enterTable, getSoldOut, getTableState } from "@/app/actions/table";
import { BrandProvider } from "@/components/brand-context";
import { ItemSheet } from "@/components/menu/item-sheet";
import { TableBill } from "@/components/table/table-bill";
import { TableCart } from "@/components/table/table-cart";
import { HelpSheet } from "@/components/table/help-sheet";
import { TableMenu } from "@/components/table/table-menu";
import { TableOrders } from "@/components/table/table-orders";
import { TableWelcome } from "@/components/table/table-welcome";
import { TableWifi } from "@/components/table/table-wifi";
import type { BrandId } from "@/lib/brand";
import { PAYMENT_LABEL } from "@/lib/payment-methods";
import { formatPKR } from "@/lib/pricing";
import type { TableState } from "@/lib/table-types";
import type { MenuCategory } from "@/lib/types";
import { useUI } from "@/lib/ui-store";
import { useLive } from "@/lib/use-live";
import { cn } from "@/lib/utils";

export type View = "welcome" | "wifi" | "menu" | "cart" | "table" | "bill";
export type Joined = Extract<TableState, { joined: true }>;

export function TableApp({ code, tableNumber, menu }: { code: string; tableNumber: number; menu: MenuCategory[] }) {
  const [state, setState] = useState<TableState | null | "missing">(null);
  const [view, setView] = useState<View>("welcome");
  const [brand, setBrand] = useState<BrandId>("grill");
  const [soldOut, setSoldOut] = useState<number[] | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const setAddHandler = useUI((s) => s.setAddHandler);
  const readyIds = useRef<Set<string> | null>(null);

  const showToast = useCallback((t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 3500);
  }, []);

  const join = useCallback(async () => {
    const s = await enterTable(code);
    setState(s ?? "missing");
  }, [code]);

  const refresh = useCallback(
    async (topic: string) => {
      if (topic === "menu" || topic === "*") setSoldOut(await getSoldOut());
      if (topic !== "menu") {
        const s = await getTableState(code);
        setState(s ?? "missing");
      }
    },
    [code],
  );

  // Join the table when the QR page opens.
  useEffect(() => {
    let alive = true;
    enterTable(code).then((s) => alive && setState(s ?? "missing"));
    return () => {
      alive = false;
    };
  }, [code]);

  const connected = useLive(`/api/live/table/${code}`, refresh);

  // Items added from the item sheet go to the shared table cart.
  useEffect(() => {
    setAddHandler(async (line) => {
      const r = await addToTableCart(code, line);
      if (r.error) return r.error;
      showToast("Added to the table cart");
    });
    return () => setAddHandler(null);
  }, [code, setAddHandler, showToast]);

  // Buzz the phone when food becomes ready.
  useEffect(() => {
    if (!state || state === "missing" || !state.joined) return;
    const ready = new Set(state.orders.flatMap((o) => o.items.filter((i) => i.status === "ready").map((i) => `${o.id}:${i.id}`)));
    if (readyIds.current) {
      const fresh = [...ready].filter((id) => !readyIds.current!.has(id));
      if (fresh.length) {
        navigator.vibrate?.([200, 100, 200]);
        showToast("🔥 Your food is ready, it's on its way to your table");
      }
    }
    readyIds.current = ready;
  }, [state, showToast]);

  const liveMenu = soldOut
    ? menu.map((c) => ({ ...c, items: c.items.map((i) => ({ ...i, isAvailable: !soldOut.includes(i.id) })) }))
    : menu;

  if (state === null) return <Shell brand="grill"><Centered>Opening table {tableNumber}…</Centered></Shell>;
  if (state === "missing") return <Shell brand="grill"><Centered>This table QR isn&apos;t active. Please ask a waiter.</Centered></Shell>;
  if (!state.joined && state.paid) {
    return (
      <Shell brand="grill">
        <Centered>
          <div className="mx-auto grid size-24 animate-rise place-items-center rounded-full bg-ok text-5xl text-on-accent">✓</div>
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.25em] text-ok">Paid · {formatPKR(state.paid.amount)}</p>
          <p className="mt-2 font-display text-5xl uppercase text-fg">Thank you, table {state.table.number}! ❤️</p>
          <div className="mt-8 rounded-card border border-line bg-surface p-5 text-fg">
            <p className="text-3xl" aria-hidden>🧾</p>
            <p className="mt-2 font-semibold">Please collect your receipt from the counter</p>
            <p className="mt-1 text-sm text-muted">Receipt {state.paid.receipt} · {PAYMENT_LABEL[state.paid.method]}</p>
          </div>
          <p className="mt-8 text-sm">We hope to see you again soon.</p>
          <button onClick={join} className="mt-4 text-sm font-semibold text-muted underline">
            Order something more
          </button>
        </Centered>
      </Shell>
    );
  }
  if (!state.joined) {
    return (
      <Shell brand="grill">
        <Centered>
          <p className="font-display text-5xl uppercase">Thanks for visiting!</p>
          <p className="mt-3 text-muted">This table&apos;s visit has ended.</p>
          <button onClick={join} className="mt-8 h-14 rounded-btn bg-accent px-8 font-bold uppercase tracking-widest text-on-accent">
            Start a new visit
          </button>
        </Centered>
      </Shell>
    );
  }

  const cartCount = state.cart.reduce((n, l) => n + l.quantity, 0);
  const activeOrders = state.orders.filter((o) => !["served", "completed", "rejected", "cancelled"].includes(o.status)).length;
  const themed: BrandId = view === "menu" ? brand : "grill";

  return (
    <Shell brand={themed}>
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line/70 bg-bg/90 px-4 py-3 backdrop-blur-xl">
        <button onClick={() => setView("welcome")} className="text-left">
          <span className="block text-[10px] font-bold uppercase tracking-[0.25em] text-muted">Table</span>
          <span className="font-display text-3xl leading-none">{String(state.table.number).padStart(2, "0")}</span>
        </button>
        <div className="ml-auto flex -space-x-2">
          {state.guests.slice(0, 5).map((g) => (
            <span key={g.id} title={g.name} className="grid size-8 place-items-center rounded-full border-2 border-bg text-xs font-bold text-[#0b0908]" style={{ background: g.color }}>
              {g.name.slice(0, 1).toUpperCase()}
            </span>
          ))}
        </div>
        <span className={cn("size-2 rounded-full", connected ? "bg-ok" : "animate-pulse bg-danger")} title={connected ? "Live" : "Reconnecting"} />
      </header>

      <main className="flex-1 pb-28">
        {view === "welcome" && <TableWelcome state={state} code={code} go={setView} onHelp={() => setHelpOpen(true)} />}
        {view === "wifi" && <TableWifi state={state} code={code} go={setView} />}
        {view === "menu" && (
          <BrandProvider id={brand}>
            <TableMenu menu={liveMenu} brand={brand} setBrand={setBrand} />
          </BrandProvider>
        )}
        {view === "cart" && <TableCart state={state} code={code} go={setView} onSent={() => showToast("Sent to the kitchen 🔥")} />}
        {view === "table" && <TableOrders state={state} go={setView} />}
        {view === "bill" && <TableBill state={state} code={code} go={setView} />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-xl grid-cols-4 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
        {[
          { v: "menu" as const, icon: "🍕", label: "Menu" },
          { v: "cart" as const, icon: "🛒", label: "Cart", badge: cartCount },
          { v: "table" as const, icon: "🍽", label: "My table", badge: activeOrders },
        ].map((t) => (
          <button key={t.v} onClick={() => setView(t.v)} className={cn("relative flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold", view === t.v ? "text-accent" : "text-muted")}>
            <span className="text-xl" aria-hidden>{t.icon}</span>
            {t.label}
            {!!t.badge && (
              <span className="absolute right-[calc(50%-1.6rem)] top-2 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-on-accent">{t.badge}</span>
            )}
          </button>
        ))}
        <button onClick={() => setHelpOpen(true)} className="flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted">
          <span className="text-xl" aria-hidden>🔔</span>
          Help
        </button>
      </nav>

      {helpOpen && <HelpSheet state={state} code={code} onClose={() => setHelpOpen(false)} onDone={showToast} />}

      {toast && (
        <div role="status" className="fixed inset-x-4 bottom-20 z-50 mx-auto max-w-md animate-rise rounded-card bg-fg px-5 py-4 text-center font-semibold text-bg shadow-pop">
          {toast}
        </div>
      )}

      <BrandProvider id={themed}>
        <ItemSheet />
      </BrandProvider>
    </Shell>
  );
}

function Shell({ brand, children }: { brand: BrandId; children: React.ReactNode }) {
  return (
    <div data-brand={brand} className="flex min-h-svh flex-1 flex-col transition-colors duration-500">
      {/* Phone-width column, also on tablets and laptops */}
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">{children}</div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="grid flex-1 place-items-center px-8 text-center text-muted">{<div>{children}</div>}</div>;
}
