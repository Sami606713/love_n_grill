"use client";

import { useRef, useState, useTransition } from "react";
import { sendTableOrder, setTableCartQuantity } from "@/app/actions/table";
import { FoodImage } from "@/components/menu/food-image";
import type { Joined, View } from "@/components/table/table-app";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import { formatPKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export function TableCart({
  state,
  code,
  go,
  onSent,
}: {
  state: Joined;
  code: string;
  go: (v: View) => void;
  onSent: () => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const key = useRef<string | null>(null);

  const total = state.cart.reduce((n, l) => n + l.unitPrice * l.quantity, 0);
  const anyUnavailable = state.cart.some((l) => !l.available);

  const send = () => {
    setError(null);
    key.current ??= crypto.randomUUID();
    const k = key.current;
    start(async () => {
      const r = await sendTableOrder(code, k);
      if (!r.ok) return setError(r.error ?? "Couldn't send. Try again.");
      key.current = null;
      onSent();
      go("table");
    });
  };

  if (state.cart.length === 0) {
    return (
      <div className="px-5 pt-16 text-center">
        <p className="text-6xl" aria-hidden>
          🛒
        </p>
        <h1 className="mt-4 text-5xl">Your cart is empty</h1>
        <p className="mt-2 text-muted">Add something tasty from the menu.</p>
        <button
          onClick={() => go("menu")}
          className="mt-8 h-14 w-full rounded-btn bg-accent font-bold uppercase tracking-widest text-on-accent"
        >
          Browse the menu
        </button>
      </div>
    );
  }

  return (
    <div className="px-4 pt-6">
      <h1 className="text-5xl">Your cart</h1>
      <p className="mt-1 text-sm text-muted">
        Goes to the kitchen for table {state.table.number}.
      </p>

      <div className="mt-6">
        <ul className="divide-y divide-line rounded-card border border-line bg-surface">
          {state.cart.map((l) => (
            <li
              key={l.id}
              className={cn("flex gap-3 p-3", !l.available && "opacity-60")}
            >
              <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-bg">
                <FoodImage src={l.image} alt="" sizes="64px" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2">
                  <p className="font-bold leading-snug">{l.name}</p>
                  <p className="shrink-0 font-semibold">
                    {formatPKR(l.unitPrice * l.quantity)}
                  </p>
                </div>
                {l.details && <p className="text-sm text-muted">{l.details}</p>}
                {l.note && (
                  <p className="text-sm italic text-muted">
                    &ldquo;{l.note}&rdquo;
                  </p>
                )}
                {!l.available && (
                  <p className="text-sm font-semibold text-danger">
                    Sold out, please remove
                  </p>
                )}
                <div className="mt-2 flex w-fit items-center rounded-full border border-line">
                  <button
                    disabled={pending}
                    onClick={() =>
                      start(() =>
                        setTableCartQuantity(code, l.id, l.quantity - 1),
                      )
                    }
                    className="grid size-9 place-items-center"
                    aria-label="Less"
                  >
                    <MinusIcon width={16} height={16} />
                  </button>
                  <span className="w-6 text-center text-sm font-bold">
                    {l.quantity}
                  </span>
                  <button
                    disabled={pending}
                    onClick={() =>
                      start(() =>
                        setTableCartQuantity(code, l.id, l.quantity + 1),
                      )
                    }
                    className="grid size-9 place-items-center"
                    aria-label="More"
                  >
                    <PlusIcon width={16} height={16} />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 rounded-card border border-line bg-surface p-4">
        <div className="flex justify-between text-xl font-bold">
          <span>Total</span>
          <span className="text-accent">{formatPKR(total)}</span>
        </div>
        <p className="mt-1 text-xs text-muted">
          Pay at the counter after your meal. Tax (if any) is added by the
          restaurant.
        </p>
      </div>

      {error && (
        <p className="mt-4 rounded-md bg-danger/15 p-3 text-sm text-danger">
          {error}
        </p>
      )}

      <button
        disabled={pending || anyUnavailable}
        onClick={send}
        className="mt-4 h-16 w-full rounded-btn bg-accent text-lg font-bold uppercase tracking-widest text-on-accent shadow-card disabled:opacity-50"
      >
        {pending ? "Sending…" : `Send to kitchen · ${formatPKR(total)}`}
      </button>
      <button
        onClick={() => go("menu")}
        className="mt-3 h-12 w-full rounded-btn border border-line font-semibold"
      >
        + Add more
      </button>
    </div>
  );
}
