"use client";

import { useEffect, useState, useTransition } from "react";
import { cancelMyPayment, demoGatewayResult, getMyBill, payBill, type MyBill } from "@/app/actions/bill";
import type { Joined, View } from "@/components/table/table-app";
import { PAYMENT_LABEL, type PaymentMethod } from "@/lib/payment-methods";
import { formatPKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const OPTIONS: { method: PaymentMethod; icon: string; hint: string; online: boolean }[] = [
  { method: "cash", icon: "💵", hint: "Pay a waiter by hand", online: false },
  { method: "jazzcash", icon: "📱", hint: "Approve in your JazzCash app", online: true },
  { method: "easypaisa", icon: "📱", hint: "Approve in your Easypaisa app", online: true },
  { method: "bank", icon: "🏦", hint: "Any bank app · Raast QR", online: true },
  { method: "card", icon: "💳", hint: "Waiter brings the card machine", online: false },
];

export function TableBill({ state, code, go }: { state: Joined; code: string; go: (v: View) => void }) {
  const [bill, setBill] = useState<MyBill | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // Reload the bill whenever the table changes (new order, payment update…).
  useEffect(() => {
    let alive = true;
    getMyBill(code)
      .then((b) => alive && setBill(b))
      .catch(() => alive && setError("Couldn't load the bill. Please try again."));
    return () => {
      alive = false;
    };
  }, [code, state]);

  const run = (fn: () => Promise<{ error?: string } | void>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (r && r.error) setError(r.error);
    });

  if (!bill) return <p className="px-5 pt-16 text-center text-muted">{error ?? "Getting your bill…"}</p>;

  const p = state.payment;

  return (
    <div className="px-4 pt-6">
      <button onClick={() => go("table")} className="text-sm font-semibold text-muted">
        ← My table
      </button>

      {/* Payment in progress */}
      {p?.status === "pending" ? (
        p.online ? (
          <DemoApproval amount={p.amount} method={p.method} demo={bill.demo} pending={pending} onResult={(ok) => run(() => demoGatewayResult(code, ok))} onCancel={() => run(() => cancelMyPayment(code))} />
        ) : (
          <section className="mt-6 rounded-card border border-accent/40 bg-surface p-6 text-center">
            <p className="text-5xl" aria-hidden>🙋</p>
            <h1 className="mt-3 text-4xl">A waiter is coming</h1>
            <p className="mt-2 text-muted">
              to collect <b className="text-fg">{formatPKR(p.amount)}</b> by {PAYMENT_LABEL[p.method].toLowerCase()}.
            </p>
            <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted">
              <span className="size-2 animate-pulse rounded-full bg-accent" /> Waiting for the waiter to confirm…
            </p>
            <button disabled={pending} onClick={() => run(() => cancelMyPayment(code))} className="mt-6 text-sm font-semibold text-muted underline">
              Pay another way
            </button>
          </section>
        )
      ) : (
        <>
          <section className="mt-4 rounded-card border border-line bg-surface p-5">
            <div className="flex items-baseline justify-between">
              <h1 className="text-4xl">Your bill</h1>
              <span className="text-sm text-muted">Table {state.table.number}</span>
            </div>
            {bill.lines.length === 0 ? (
              <p className="mt-6 text-center text-muted">Nothing to pay. Everything is settled. 🙌</p>
            ) : (
              <>
                <ul className="mt-4 space-y-2 border-t border-dashed border-line pt-4">
                  {bill.lines.map((l) => (
                    <li key={l.key} className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {l.quantity}× {l.name}
                        </p>
                        {l.details && <p className="truncate text-sm text-muted">{l.details}</p>}
                      </div>
                      <span className="shrink-0 tabular-nums">{l.lineTotal.toLocaleString("en-PK")}</span>
                    </li>
                  ))}
                </ul>
                <dl className="mt-4 space-y-1 border-t border-dashed border-line pt-4 text-sm">
                  {bill.tax > 0 && (
                    <>
                      <div className="flex justify-between text-muted">
                        <dt>Subtotal</dt>
                        <dd>{formatPKR(bill.subtotal)}</dd>
                      </div>
                      <div className="flex justify-between text-muted">
                        <dt>Tax</dt>
                        <dd>{formatPKR(bill.tax)}</dd>
                      </div>
                    </>
                  )}
                  <div className="flex items-baseline justify-between pt-1">
                    <dt className="font-semibold">Total</dt>
                    <dd className="font-display text-4xl">{formatPKR(bill.total)}</dd>
                  </div>
                </dl>
              </>
            )}
          </section>

          {p?.status === "failed" && <p className="mt-4 rounded-btn bg-danger/15 p-3 text-sm text-danger">The payment didn&apos;t go through. Please try again or choose another way.</p>}

          {bill.lines.length > 0 &&
            (bill.inKitchen ? (
              <p className="mt-4 rounded-btn bg-accent/10 p-4 text-center text-sm">🔥 Some food is still on its way. You can pay once it&apos;s on your table.</p>
            ) : (
              <section className="mt-6">
                <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-muted">How would you like to pay?</h2>
                <div className="mt-3 grid gap-2">
                  {OPTIONS.filter((o) => !o.online || bill.online).map((o) => (
                    <button
                      key={o.method}
                      disabled={pending}
                      onClick={() => run(() => payBill(code, o.method))}
                      className="flex items-center gap-4 rounded-card border border-line bg-surface px-4 py-3.5 text-left transition hover:border-accent disabled:opacity-50"
                    >
                      <span className="text-2xl" aria-hidden>{o.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{PAYMENT_LABEL[o.method]}</span>
                        <span className="block text-sm text-muted">{o.hint}</span>
                      </span>
                      <span className="text-muted">→</span>
                    </button>
                  ))}
                </div>
                {!bill.online && <p className="mt-3 text-center text-xs text-muted">JazzCash, Easypaisa and bank payments are coming soon.</p>}
              </section>
            ))}
        </>
      )}

      {error && <p className="mt-4 rounded-btn bg-danger/15 p-3 text-sm text-danger">{error}</p>}
    </div>
  );
}

/**
 * Online payment step. With a real gateway this is "approve the request in your
 * app" and the gateway's server confirms. In DEMO mode the buttons below stand
 * in for the guest's wallet app.
 */
function DemoApproval({
  amount,
  method,
  demo,
  pending,
  onResult,
  onCancel,
}: {
  amount: number;
  method: PaymentMethod;
  demo: boolean;
  pending: boolean;
  onResult: (ok: boolean) => void;
  onCancel: () => void;
}) {
  return (
    <section className="mt-6 rounded-card border border-line bg-surface p-6 text-center">
      <p className="text-5xl" aria-hidden>{method === "bank" ? "🏦" : "📱"}</p>
      <h1 className="mt-3 text-3xl">
        {method === "bank" ? "Pay with your bank app" : `Approve in your ${PAYMENT_LABEL[method]} app`}
      </h1>
      <p className="mt-2 text-muted">
        A request for <b className="text-fg">{formatPKR(amount)}</b> to Love n&apos; Grill has been sent.
      </p>
      <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted">
        <span className="size-2 animate-pulse rounded-full bg-accent" /> Waiting for your payment…
      </p>

      {demo && (
        <div className="mt-6 rounded-card border-2 border-dashed border-accent-2/60 p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-accent-2">Demo · no real money</p>
          <p className="mt-1 text-xs text-muted">These buttons pretend to be the {PAYMENT_LABEL[method]} app.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button disabled={pending} onClick={() => onResult(false)} className="h-11 rounded-btn border border-line text-sm font-semibold">
              Decline
            </button>
            <button disabled={pending} onClick={() => onResult(true)} className="h-11 rounded-btn bg-ok text-sm font-bold text-on-accent">
              Approve {formatPKR(amount)}
            </button>
          </div>
        </div>
      )}

      <button disabled={pending} onClick={onCancel} className={cn("mt-6 text-sm font-semibold text-muted underline")}>
        Pay another way
      </button>
    </section>
  );
}
