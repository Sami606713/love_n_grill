import Link from "next/link";
import { ClockIcon, InstagramIcon, PhoneIcon, PinIcon, TikTokIcon, WhatsAppIcon } from "@/components/ui/icons";
import { BRANDS, href, otherBrand, type BrandId } from "@/lib/brand";
import { getSettings } from "@/lib/menu";
import { cn } from "@/lib/utils";

export async function SiteFooter({ brand }: { brand: BrandId }) {
  const s = await getSettings();
  const other = otherBrand(brand);
  const social = "grid size-11 place-items-center rounded-full border border-line transition-colors hover:border-accent hover:text-accent";

  return (
    <footer className="relative mt-auto overflow-hidden border-t border-line bg-surface">
      {/* Giant wordmark */}
      <div aria-hidden className="pointer-events-none select-none overflow-hidden px-5 pt-10 md:px-10">
        <p
          className={cn(
            "whitespace-nowrap font-display leading-[0.8] text-fg/[0.06]",
            brand === "grill" ? "text-[19vw] uppercase" : "text-[17vw] font-medium italic tracking-tight",
          )}
        >
          {brand === "grill" ? "Love n' Grill" : "love n' brew"}
        </p>
      </div>

      <div className="relative mx-auto grid max-w-[90rem] gap-12 px-5 pb-14 pt-6 md:grid-cols-[1.3fr_1fr_1fr_1fr] md:px-10">
        <div>
          <p className="max-w-xs text-lg text-muted">{BRANDS[brand].tagline}</p>
          <div className="mt-6 flex gap-3">
            {s.instagram && <a href={s.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className={social}><InstagramIcon /></a>}
            {s.tiktok && <a href={s.tiktok} target="_blank" rel="noreferrer" aria-label="TikTok" className={social}><TikTokIcon /></a>}
            <a href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noreferrer" aria-label="WhatsApp" className={social}><WhatsAppIcon /></a>
          </div>
        </div>

        <div>
          <p className="eyebrow">Explore</p>
          <ul className="mt-5 space-y-3 text-fg/80">
            <li><Link href={href(brand, "/menu")} className="hover:text-accent">Menu</Link></li>
            <li><Link href={href(brand, "/story")} className="hover:text-accent">Our story</Link></li>
            <li><Link href={href(brand, "/contact")} className="hover:text-accent">Visit us</Link></li>
          </ul>
        </div>

        <div>
          <p className="eyebrow">Also by us</p>
          <Link href={href(other.id, "/")} className="group mt-5 block">
            <span className="text-2xl font-bold">{other.switchEmoji} {other.name}</span>
            <span className="mt-1 block text-muted group-hover:text-fg">{other.tagline}</span>
          </Link>
        </div>

        <div>
          <p className="eyebrow">Visit</p>
          <ul className="mt-5 space-y-4 text-fg/80">
            <li className="flex gap-3"><PinIcon className="mt-0.5 shrink-0 text-accent-2" />{s.address}</li>
            <li className="flex gap-3"><ClockIcon className="mt-0.5 shrink-0 text-accent-2" />{s.hours}</li>
            <li className="flex gap-3">
              <PhoneIcon className="mt-0.5 shrink-0 text-accent-2" />
              <a href={`tel:${s.phone.replace(/\s/g, "")}`} className="hover:text-accent">{s.phone}</a>
            </li>
          </ul>
        </div>
      </div>
      <div className="relative border-t border-line px-5 py-6 text-center text-xs text-muted md:px-10">
        Love n&apos; Grill &amp; Love n&apos; Brew · G.T. Road, Pandak, Haripur
      </div>
    </footer>
  );
}
