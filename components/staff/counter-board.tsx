"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";
import { claimPrint, confirmPayment, getCounter, rejectPayment, type CounterPayment } from "@/app/actions/bill";
import { PAYMENT_LABEL } from "@/lib/payment-methods";
import { formatPKR } from "@/lib/pricing";
import { useLive } from "@/lib/use-live";
import { cn } from "@/lib/utils";

type Data = { pending: CounterPayment[]; paid: CounterPayment[] };

const card = "rounded-card border border-line bg-surface shadow-card";
const PRINTER_KEY = "lng_counter_printer";
/** Only fresh payments auto-print, so switching printing on doesn't print a backlog. */
const AUTO_PRINT_WINDOW = 10 * 60_000;

/** This screen's "auto-print" choice lives in the browser (each counter PC decides). */
function subscribePrinter(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(PRINTER_KEY, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(PRINTER_KEY, cb);
  };
}

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit" });

export function CounterBoard({ initial }: { initial: Data }) {
  const [data, setData] = useState(initial);
  const printer = useSyncExternalStore(subscribePrinter, () => localStorage.getItem(PRINTER_KEY) === "1", () => false);
  const [printing, setPrinting] = useState<string | null>(null);
  const queue = useRef<string[]>([]);
  const frame = useRef<HTMLIFrameElement>(null);

  const reload = useCallback(async () => setData(await getCounter()), []);
  const connected = useLive("/api/live/kitchen", (topic) => {
    if (topic === "kitchen" || topic === "*") void reload();
  });

  const togglePrinter = () => {
    const next = !printer;
    localStorage.setItem(PRINTER_KEY, next ? "1" : "0");
    window.dispatchEvent(new Event(PRINTER_KEY));
    toast.success(next ? "This screen now prints receipts automatically" : "Automatic printing is off on this screen");
  };

  // Print one receipt at a time in a hidden frame.
  const printNext = useCallback(() => {
    if (printing || !frame.current) return;
    const id = queue.current.shift();
    if (!id) return;
    setPrinting(id);
    frame.current.src = `/counter/receipt/${id}?auto=1`;
    setTimeout(() => setPrinting(null), 4000);
  }, [printing]);

  // New paid payment → the first counter screen to claim it prints it.
  useEffect(() => {
    if (!printer) return;
    const fresh = data.paid.filter((p) => !p.printedAt && p.paidAt && Date.now() - new Date(p.paidAt).getTime() < AUTO_PRINT_WINDOW);
    for (const p of fresh) {
      if (queue.current.includes(p.id)) continue;
      void claimPrint(p.id).then((mine) => {
        if (!mine) return;
        queue.current.push(p.id);
        printNext();
      });
    }
  }, [data, printer, printNext]);
  useEffect(() => {
    if (!printing) printNext();
  }, [printing, printNext]);

  const total = data.paid.reduce((n, p) => n + p.amount, 0);

  return (
    <div className="grid gap-6">
      <div className={cn(card, "flex flex-wrap items-center gap-4 p-4")}>
        <span className={cn("flex items-center gap-2 text-sm", connected ? "text-ok" : "text-danger")}>
          <span className={cn("size-2.5 rounded-full", connected ? "bg-ok" : "animate-pulse bg-danger")} />
          {connected ? "Live" : "Reconnecting…"}
        </span>
        <span className="text-sm text-muted">
          Today: <b className="text-fg">{data.paid.length}</b> table payments · <b className="text-fg">{formatPKR(total)}</b>
        </span>
        <button
          onClick={togglePrinter}
          className={cn("ml-auto flex h-10 items-center gap-2 rounded-btn border px-4 text-sm font-semibold", printer ? "border-ok bg-ok/10 text-ok" : "border-line")}
        >
          🖨 {printer ? "Auto-print is ON on this screen" : "Turn on auto-print here"}
        </button>
      </div>

      <section>
        <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-muted">Waiting for payment</h2>
        <div className="mt-3 grid gap-3">
          {data.pending.length === 0 && <p className={cn(card, "p-6 text-center text-sm text-muted")}>No table is paying right now.</p>}
          {data.pending.map((p) => (
            <PendingRow key={p.id} p={p} />
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-muted">Paid today</h2>
        <div className={cn(card, "mt-3 divide-y divide-line")}>
          {data.paid.length === 0 && <p className="p-6 text-center text-sm text-muted">No table payments yet today.</p>}
          {data.paid.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
              <span className="w-16 font-mono text-muted">{p.receipt}</span>
              <span className="w-20 font-semibold">Table {p.table}</span>
              <span className="w-28">{PAYMENT_LABEL[p.method]}</span>
              <span className="w-24 font-semibold tabular-nums">{formatPKR(p.amount)}</span>
              <span className="text-muted">{p.paidAt && time(p.paidAt)}</span>
              <span className="text-xs text-muted">{p.confirmedBy?.replace(/^[a-z]+:/, "")}</span>
              <span className={cn("ml-auto text-xs", p.printedAt ? "text-ok" : "text-muted")}>{p.printedAt ? `🖨 printed ${time(p.printedAt)}` : "not printed"}</span>
              <a href={`/counter/receipt/${p.id}`} target="_blank" rel="noreferrer" className="rounded-btn border border-line px-3 py-1.5 text-xs font-semibold hover:border-fg/30">
                Receipt
              </a>
            </div>
          ))}
        </div>
      </section>

      <details className={cn(card, "p-4 text-sm")}>
        <summary className="cursor-pointer font-semibold">Printing without the &quot;Print?&quot; window</summary>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-muted">
          <li>Connect the 80 mm receipt printer to this computer and make it the default printer.</li>
          <li>
            Start Chrome with <code className="rounded bg-bg px-1">--kiosk-printing</code> (add it to the Chrome shortcut&apos;s target).
          </li>
          <li>Open this Counter page and turn on auto-print. Receipts print by themselves when a table pays.</li>
        </ol>
      </details>

      {/* Hidden frame that prints receipts */}
      <iframe ref={frame} title="Receipt printer" className="pointer-events-none fixed -left-[9999px] top-0 h-[600px] w-[320px] opacity-0" aria-hidden />
    </div>
  );
}

function PendingRow({ p }: { p: CounterPayment }) {
  const [pending, start] = useTransition();
  const [sure, setSure] = useState(false);
  const online = p.provider !== "counter";
  return (
    <div className={cn(card, "flex flex-wrap items-center gap-4 border-accent/50 p-4")}>
      <span className="grid size-12 place-items-center rounded-full bg-accent/15 font-display text-xl">{p.table}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          Table {p.table} · {PAYMENT_LABEL[p.method]} · <span className="tabular-nums">{formatPKR(p.amount)}</span>
        </p>
        <p className="text-sm text-muted">
          {online ? `Waiting for ${PAYMENT_LABEL[p.method]} to confirm…` : `Collect ${p.method === "cash" ? "cash" : "by card machine"} at the table`} · since {time(p.createdAt)}
        </p>
      </div>
      {!online && (
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await confirmPayment(p.id);
              if (r.error) toast.error(r.error);
              else toast.success(`Table ${p.table} paid · ${formatPKR(p.amount)}`);
            })
          }
          className="h-11 rounded-btn bg-ok px-5 text-sm font-bold text-on-accent disabled:opacity-50"
        >
          ✓ Received {formatPKR(p.amount)}
        </button>
      )}
      {sure ? (
        <button disabled={pending} onClick={() => start(() => rejectPayment(p.id))} className="h-11 rounded-btn bg-danger px-4 text-sm font-bold text-white">
          Cancel payment?
        </button>
      ) : (
        <button onClick={() => setSure(true)} className="h-11 rounded-btn border border-line px-4 text-sm font-semibold" aria-label="Cancel this payment">
          ✕
        </button>
      )}
    </div>
  );
}
