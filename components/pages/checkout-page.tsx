import { CheckoutForm } from "@/components/cart/checkout-form";
import type { BrandId } from "@/lib/brand";
import { getDeliveryZones, getSettings } from "@/lib/menu";

export async function CheckoutPage({ brand }: { brand: BrandId }) {
  const [zones, settings] = await Promise.all([getDeliveryZones(), getSettings()]);
  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-28 md:px-10 md:pt-32">
      <p className="eyebrow">Almost there</p>
      <h1 className="mt-3 text-6xl md:text-7xl">{brand === "grill" ? "Checkout" : <>Check<em className="text-accent-2">out</em></>}</h1>
      <p className="mt-3 text-muted">Food and drinks from both Love n&apos; Grill and Love n&apos; Brew go in one order.</p>
      <CheckoutForm zones={zones} taxPercent={settings.taxPercent} ordering={{ acceptingOrders: settings.acceptingOrders, pausedUntil: settings.pausedUntil, openingHours: settings.openingHours }} />
    </div>
  );
}
