import { buttonStyles } from "@/components/ui/button";
import { ClockIcon, InstagramIcon, PhoneIcon, PinIcon, TikTokIcon, WhatsAppIcon } from "@/components/ui/icons";
import type { BrandId } from "@/lib/brand";
import { getSettings } from "@/lib/menu";
import { cn } from "@/lib/utils";

export async function ContactPage({ brand }: { brand: BrandId }) {
  const s = await getSettings();
  const mapQuery = `${s.latitude},${s.longitude}`;
  const card = cn("rounded-card bg-surface p-6", brand === "grill" ? "border border-line" : "shadow-card");

  return (
    <div className="mx-auto max-w-[90rem] px-5 pb-24 pt-28 md:px-10 md:pt-32">
      <p className="eyebrow">Visit us</p>
      {brand === "grill" ? (
        <h1 className="mt-3 text-giant">
          Come <span className="text-accent">hungry.</span>
        </h1>
      ) : (
        <h1 className="mt-3 text-giant">
          Pull up a <em className="text-accent-2">chair.</em>
        </h1>
      )}
      <p className="mt-4 text-lg text-muted">Love n&apos; Grill and Love n&apos; Brew share one roof on G.T. Road.</p>

      <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4">
          <div className={cn(card, "flex gap-4")}>
            <PinIcon className="mt-1 shrink-0 text-accent-2" />
            <div>
              <p className="font-bold">Address</p>
              <p className="mt-1 text-muted">{s.address}</p>
              <a href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-semibold text-accent-2 hover:text-accent">
                Open in Google Maps →
              </a>
            </div>
          </div>
          <div className={cn(card, "flex gap-4")}>
            <ClockIcon className="mt-1 shrink-0 text-accent-2" />
            <div>
              <p className="font-bold">Opening hours</p>
              <p className="mt-1 text-muted">{s.hours}</p>
            </div>
          </div>
          <div className={card}>
            <p className="font-bold">Order by phone</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a href={`tel:${s.phone.replace(/\s/g, "")}`} className={buttonStyles()}>
                <PhoneIcon width={18} height={18} /> {s.phone}
              </a>
              <a href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noreferrer" className={buttonStyles({ variant: "outline" })}>
                <WhatsAppIcon width={18} height={18} /> WhatsApp
              </a>
            </div>
            <div className="mt-6 flex gap-6 border-t border-line pt-5">
              {s.instagram && (
                <a href={s.instagram} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-muted hover:text-accent">
                  <InstagramIcon width={18} height={18} /> Instagram
                </a>
              )}
              {s.tiktok && (
                <a href={s.tiktok} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-muted hover:text-accent">
                  <TikTokIcon width={18} height={18} /> TikTok
                </a>
              )}
            </div>
          </div>
        </div>

        <div className={cn("relative min-h-96 overflow-hidden rounded-card", brand === "grill" ? "border border-line" : "shadow-card")}>
          <iframe
            title="Love n' Grill on the map"
            src={`https://www.google.com/maps?q=${mapQuery}&z=16&output=embed`}
            className={cn("absolute inset-0 size-full", brand === "grill" && "[filter:invert(0.92)_hue-rotate(180deg)_saturate(0.6)]")}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    </div>
  );
}
