"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { placeOrder } from "@/app/actions/orders";
import { Button, buttonStyles } from "@/components/ui/button";
import { FoodImage } from "@/components/menu/food-image";
import { useBrand } from "@/components/brand-context";
import { href } from "@/lib/brand";
import { cartSubtotal, useCart } from "@/lib/cart-store";
import { onlineOrdering, type OrderingSettings } from "@/lib/hours";
import { formatPKR } from "@/lib/pricing";
import type { DeliveryZone } from "@/lib/types";
import { useHydrated } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

type OrderType = "takeaway" | "delivery";
type Payment = "cash" | "card" | "jazzcash" | "easypaisa";

const paymentOptions: Record<OrderType, { value: Payment; label: string; hint: string }[]> = {
  takeaway: [
    { value: "cash", label: "Cash at counter", hint: "Pay when you pick up" },
    { value: "card", label: "Card at counter", hint: "Debit / credit card" },
    { value: "jazzcash", label: "JazzCash", hint: "We'll confirm your transfer" },
    { value: "easypaisa", label: "Easypaisa", hint: "We'll confirm your transfer" },
  ],
  delivery: [
    { value: "cash", label: "Cash on delivery", hint: "Pay the rider" },
    { value: "jazzcash", label: "JazzCash", hint: "We'll confirm your transfer" },
    { value: "easypaisa", label: "Easypaisa", hint: "We'll confirm your transfer" },
  ],
};

const inputCls =
  "mt-2 h-12 w-full rounded-xl border bg-bg px-4 placeholder:text-muted/60 focus:border-accent focus:outline-none";

export function CheckoutForm({ zones, taxPercent, ordering }: { zones: DeliveryZone[]; taxPercent: number; ordering: OrderingSettings }) {
  const now = useNow();
  const status = now ? onlineOrdering(ordering, now) : { open: true as const };
  const closedReason = status.open ? null : status.reason;
  const router = useRouter();
  const brand = useBrand();
  const hydrated = useHydrated();
  const lines = useCart((s) => s.lines);
  const clear = useCart((s) => s.clear);

  const [type, setType] = useState<OrderType>("takeaway");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [zoneId, setZoneId] = useState<number | "">("");
  const [notes, setNotes] = useState("");
  const [payment, setPayment] = useState<Payment>("cash");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // One key per checkout attempt (created on first submit and reused on retries),
  // so a double tap can never create two orders.
  const idempotencyKey = useRef<string | null>(null);

  const subtotal = cartSubtotal(lines);
  const zone = zones.find((z) => z.id === zoneId);
  const deliveryFee = type === "delivery" ? (zone?.fee ?? 0) : 0;
  const tax = Math.round((subtotal * taxPercent) / 100);
  const total = subtotal + deliveryFee + tax;
  const belowMinimum = type === "delivery" && zone && subtotal < zone.minOrder;

  if (!hydrated) return <div className="mt-10 h-96 animate-pulse rounded-card bg-surface" />;

  if (lines.length === 0) {
    return (
      <div className="mt-10 rounded-card border border-line bg-surface p-12 text-center">
        <p className="font-display text-3xl">Your cart is empty</p>
        <p className="mt-2 text-muted">Pick something delicious first.</p>
        <Link href={href(brand.id, "/menu")} className={buttonStyles({ className: "mt-6" })}>Browse the menu</Link>
      </div>
    );
  }

  const switchType = (t: OrderType) => {
    setType(t);
    if (!paymentOptions[t].some((p) => p.value === payment)) setPayment("cash");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    idempotencyKey.current ??= crypto.randomUUID();
    const key = idempotencyKey.current;
    startTransition(async () => {
      const res = await placeOrder({
        type,
        name,
        phone,
        address: type === "delivery" ? address : undefined,
        zoneId: type === "delivery" && zoneId ? zoneId : undefined,
        notes: notes || undefined,
        paymentMethod: payment,
        idempotencyKey: key,
        lines: lines.map((l) => ({
          itemId: l.itemId,
          variantId: l.variantId,
          modifierIds: l.modifierIds,
          quantity: l.quantity,
          note: l.note,
        })),
      });
      if (res.ok) {
        clear();
        router.push(href(brand.id, `/track/${res.orderId}`));
      } else {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.error);
      }
    });
  };

  return (
    <form onSubmit={submit} className="mt-10 grid gap-8 lg:grid-cols-[1fr_400px]" noValidate>
      <div className="space-y-8">
        {/* Order type */}
        <fieldset className="rounded-card border border-line bg-surface p-6 md:p-8">
          <legend className="sr-only">Order type</legend>
          <p className="font-display text-2xl">How would you like it?</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {(["takeaway", "delivery"] as const).map((t) => (
              <label
                key={t}
                className={cn(
                  "cursor-pointer rounded-xl border p-4 transition-all",
                  type === t ? "border-accent bg-accent/10 ring-2 ring-accent" : "border-line hover:border-fg/30",
                )}
              >
                <input type="radio" name="type" className="sr-only" checked={type === t} onChange={() => switchType(t)} />
                <span className="block text-lg font-bold">{t === "takeaway" ? "Takeaway" : "Delivery"}</span>
                <span className="text-sm text-muted">{t === "takeaway" ? "Pick up from Pandak" : "To your door"}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* Details */}
        <fieldset className="rounded-card border border-line bg-surface p-6 md:p-8">
          <legend className="sr-only">Your details</legend>
          <p className="font-display text-2xl">Your details</p>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <label className="block">
              <span className="font-semibold">Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={cn(inputCls, errors.name ? "border-danger" : "border-line")} placeholder="Your name" />
              {errors.name && <span className="mt-1 block text-sm text-danger">{errors.name}</span>}
            </label>
            <label className="block">
              <span className="font-semibold">Mobile number</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" className={cn(inputCls, errors.phone ? "border-danger" : "border-line")} placeholder="03xx xxxxxxx" />
              {errors.phone && <span className="mt-1 block text-sm text-danger">{errors.phone}</span>}
            </label>

            {type === "delivery" && (
              <>
                <label className="block md:col-span-2">
                  <span className="font-semibold">Delivery area</span>
                  <select
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value ? Number(e.target.value) : "")}
                    className={cn(inputCls, errors.zoneId ? "border-danger" : "border-line")}
                  >
                    <option value="">Choose your area</option>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} · {z.fee ? formatPKR(z.fee) : "Free delivery"} · min {formatPKR(z.minOrder)}
                      </option>
                    ))}
                  </select>
                  {errors.zoneId && <span className="mt-1 block text-sm text-danger">{errors.zoneId}</span>}
                </label>
                <label className="block md:col-span-2">
                  <span className="font-semibold">Full address</span>
                  <textarea
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    rows={3}
                    autoComplete="street-address"
                    className={cn(inputCls, "h-auto py-3", errors.address ? "border-danger" : "border-line")}
                    placeholder="House, street, nearby landmark"
                  />
                  {errors.address && <span className="mt-1 block text-sm text-danger">{errors.address}</span>}
                </label>
              </>
            )}

            <label className="block md:col-span-2">
              <span className="font-semibold">Note for the kitchen <span className="font-normal text-muted">(optional)</span></span>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={cn(inputCls, "h-auto border-line py-3")} placeholder="Anything we should know?" />
            </label>
          </div>
        </fieldset>

        {/* Payment */}
        <fieldset className="rounded-card border border-line bg-surface p-6 md:p-8">
          <legend className="sr-only">Payment</legend>
          <p className="font-display text-2xl">Payment</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {paymentOptions[type].map((p) => (
              <label
                key={p.value}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-all",
                  payment === p.value ? "border-accent bg-accent/10" : "border-line hover:border-fg/30",
                )}
              >
                <input type="radio" name="payment" checked={payment === p.value} onChange={() => setPayment(p.value)} className="size-4 accent-[var(--b-accent)]" />
                <span>
                  <span className="block font-bold">{p.label}</span>
                  <span className="text-sm text-muted">{p.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {/* Summary */}
      <aside className="h-fit rounded-card border border-line bg-surface p-6 lg:sticky lg:top-28">
        <p className="font-display text-2xl">Order summary</p>
        <ul className="mt-5 max-h-80 divide-y divide-line/60 overflow-y-auto">
          {lines.map((l) => (
            <li key={l.key} className="flex gap-3 py-3">
              <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-bg">
                <FoodImage src={l.image} alt="" sizes="56px" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">
                  <span className="text-accent">{l.quantity}×</span> {l.name}
                </p>
                <p className="truncate text-sm text-muted">{[l.variantLabel, ...l.modifierLabels].filter(Boolean).join(" · ")}</p>
              </div>
              <p className="shrink-0 font-semibold">{formatPKR(l.unitPrice * l.quantity)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-line pt-4">
          <div className="flex justify-between text-muted"><dt>Subtotal</dt><dd>{formatPKR(subtotal)}</dd></div>
          {type === "delivery" && (
            <div className="flex justify-between text-muted">
              <dt>Delivery</dt>
              <dd>{zone ? (zone.fee ? formatPKR(zone.fee) : "Free") : "Choose area"}</dd>
            </div>
          )}
          {tax > 0 && <div className="flex justify-between text-muted"><dt>Tax ({taxPercent}%)</dt><dd>{formatPKR(tax)}</dd></div>}
          <div className="flex justify-between pt-2 text-xl font-bold"><dt>Total</dt><dd className="text-accent">{formatPKR(total)}</dd></div>
        </dl>

        {belowMinimum && (
          <p className="mt-4 rounded-xl bg-danger/15 p-3 text-sm text-danger">
            Minimum order for {zone.name} is {formatPKR(zone.minOrder)}. Add {formatPKR(zone.minOrder - subtotal)} more.
          </p>
        )}
        {formError && (
          <p className="mt-4 rounded-xl bg-danger/15 p-3 text-sm text-danger" role="alert">
            {formError}
          </p>
        )}
        {closedReason && <p className="mt-4 rounded-xl bg-danger/15 p-3 text-sm text-danger">{closedReason}</p>}

        <Button type="submit" size="lg" className="mt-5 w-full" disabled={pending || !!closedReason || !!belowMinimum}>
          {pending ? "Sending to the kitchen…" : `Place order · ${formatPKR(total)}`}
        </Button>
        <p className="mt-3 text-center text-xs text-muted">Prices are confirmed by the restaurant when you place the order.</p>
      </aside>
    </form>
  );
}
