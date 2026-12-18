import Image from "next/image";
import Link from "next/link";
import { DealCard } from "@/components/menu/deal-card";
import { MenuCard } from "@/components/menu/menu-card";
import { LinkButton } from "@/components/ui/button";
import { CircleText } from "@/components/ui/circle-text";
import { ArrowRightIcon, ClockIcon, FlameIcon, PinIcon } from "@/components/ui/icons";
import { belongsTo } from "@/lib/brand";
import { getMenu, getSettings } from "@/lib/menu";

// Fixed (not random) so server and browser render the same embers.
const EMBERS = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i * 0.73) % 6,
  duration: 5 + ((i * 1.3) % 5),
  size: 2 + (i % 4),
  drift: ((i % 5) - 2) * 25,
}));

const TICKER = ["Wood-fired pizza", "Smash burgers", "Injected broast", "Peri-peri wings", "Loaded fries", "Shogal Mela", "Open till 1 AM"];

export async function GrillHome() {
  const [menu, settings] = await Promise.all([getMenu(), getSettings()]);
  const cats = menu.filter((c) => belongsTo("grill", c.slug));
  const items = cats.flatMap((c) => c.items.map((i) => ({ ...i, icon: c.icon })));
  const hitList = items.filter((i) => i.isPopular && i.image && i.categorySlug !== "deals").slice(0, 8);
  const deals = cats.find((c) => c.slug === "deals")?.items.slice(0, 6) ?? [];

  const bento = ["pizzas", "beef-burgers", "broast", "wings", "chicken-burgers", "pasta"]
    .map((slug) => cats.find((c) => c.slug === slug))
    .filter((c) => !!c)
    .map((c) => ({ ...c, cover: c.items.find((i) => i.image)?.image ?? null }));

  return (
    <>
      {/* ═════════ HERO ═════════ */}
      <section className="grain relative isolate min-h-svh overflow-hidden pt-18">
        <div aria-hidden className="absolute inset-0 -z-10">
          <div className="absolute -right-40 top-10 size-[50rem] animate-flicker rounded-full bg-accent/25 blur-[140px]" />
          <div className="absolute -bottom-40 left-0 size-[30rem] rounded-full bg-accent-2/10 blur-[120px]" />
          {EMBERS.map((e, i) => (
            <span
              key={i}
              className="absolute bottom-0 animate-ember rounded-full bg-accent-2"
              style={{
                left: `${e.left}%`,
                width: e.size,
                height: e.size,
                animationDelay: `${e.delay}s`,
                animationDuration: `${e.duration}s`,
                boxShadow: "0 0 10px 2px rgba(255,140,30,.8)",
                ["--drift" as string]: `${e.drift}px`,
              }}
            />
          ))}
        </div>

        <div className="relative mx-auto max-w-[90rem] px-5 md:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3 pt-6 text-xs font-semibold uppercase tracking-[0.25em] text-muted">
            <span className="flex items-center gap-2 text-accent">
              <FlameIcon width={14} height={14} /> G.T. Road · Pandak · Haripur
            </span>
            <span className="flex items-center gap-2">
              <span className="size-2 animate-pulse-ring rounded-full bg-ok" /> Kitchen open till 1 AM
            </span>
          </div>

          <h1 className="relative z-0 mt-8 text-mega animate-rise">
            <span className="block">Forged</span>
            <span className="block text-outline">in fire</span>
          </h1>

          {/* Burger breaks through the headline */}
          <div className="pointer-events-none absolute right-[-10%] top-[20%] z-10 aspect-[890/560] w-[75%] sm:top-[16%] lg:right-[-3%] lg:top-[12%] lg:w-[48%]">
            <Image
              src="/uploads/bbg-burger.jpeg"
              alt="BBQ Beef Special burger dripping with cheese and BBQ sauce"
              fill
              priority
              sizes="(max-width: 1024px) 80vw, 55vw"
              className="object-contain [mask-image:radial-gradient(ellipse_at_center,black_48%,transparent_70%)]"
            />
          </div>

          <div className="relative z-20 mt-10 grid gap-10 pb-16 lg:mt-4 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="max-w-xl">
              <p className="text-lg leading-relaxed text-fg/75 md:text-xl">
                Pizzas from a blazing oven, smash patties seared hard, broast injected and fried to order. Haripur&apos;s late-night
                fire pit since day one.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <LinkButton href="/menu" size="lg">
                  Order now <ArrowRightIcon width={18} height={18} />
                </LinkButton>
                <LinkButton href="/menu#deals" size="lg" variant="outline">
                  Squad deals
                </LinkButton>
              </div>
            </div>
            <div className="flex items-end gap-8">
              <dl className="flex gap-8">
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-[0.25em] text-muted">Google rating</dt>
                  <dd className="font-display text-5xl">4.3<span className="text-accent">★</span></dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-[0.25em] text-muted">On the menu</dt>
                  <dd className="font-display text-5xl">{items.length}</dd>
                </div>
              </dl>
              <Link href="/menu" className="hidden text-accent transition-colors hover:text-accent-2 md:block" aria-label="Order now">
                <CircleText text="order now · order now · " className="size-32">
                  <FlameIcon width={34} height={34} />
                </CircleText>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ═════════ TICKER ═════════ */}
      <div className="relative z-10 -my-2 -rotate-[1.5deg] overflow-hidden border-y-2 border-bg bg-accent py-4 text-on-accent">
        <div className="flex w-max animate-marquee">
          {[0, 1].map((k) => (
            <div key={k} className="flex shrink-0 items-center" aria-hidden={k === 1}>
              {TICKER.map((t) => (
                <span key={t} className="flex items-center font-display text-3xl uppercase md:text-4xl">
                  <span className="px-6">{t}</span>
                  <span aria-hidden>✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ═════════ HIT LIST ═════════ */}
      <section className="pt-28">
        <div className="mx-auto flex max-w-[90rem] flex-wrap items-end justify-between gap-6 px-5 md:px-10">
          <div>
            <p className="eyebrow">What Haripur orders</p>
            <h2 className="mt-3 text-giant">The hit list</h2>
          </div>
          <Link href="/menu" className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-accent hover:text-accent-2">
            Full menu <ArrowRightIcon width={18} height={18} />
          </Link>
        </div>
        <div className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-6 md:px-10 [scroll-padding-inline:1.25rem] md:[scroll-padding-inline:2.5rem]">
          {hitList.map((item, i) => (
            <div key={item.id} className="w-[78vw] shrink-0 snap-start sm:w-[340px]">
              <MenuCard item={item} icon={item.icon} index={i} />
            </div>
          ))}
        </div>
      </section>

      {/* ═════════ CATEGORY BENTO ═════════ */}
      <section className="mx-auto max-w-[90rem] px-5 pt-24 md:px-10">
        <p className="eyebrow">Pick your fire</p>
        <h2 className="mt-3 text-giant">Straight off the grill</h2>
        <div className="mt-10 grid auto-rows-[220px] grid-cols-2 gap-4 md:auto-rows-[260px] lg:grid-cols-4">
          {bento.map((c, i) => (
            <Link
              key={c.slug}
              href={`/menu#${c.slug}`}
              className={`group relative overflow-hidden rounded-card border border-line bg-surface ${i === 0 ? "col-span-2 row-span-2" : ""} ${i >= 3 ? "lg:col-span-2" : ""} ${i === 5 ? "col-span-2" : ""}`}
            >
              {c.cover && (
                <Image src={c.cover} alt="" fill sizes="(max-width: 1024px) 50vw, 40vw" className="object-cover opacity-80 transition-all duration-700 group-hover:scale-110 group-hover:opacity-100" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5 md:p-7">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.25em] text-accent-2">{c.items.length} items</p>
                  <h3 className={i === 0 ? "mt-1 text-6xl md:text-8xl" : "mt-1 text-4xl md:text-5xl"}>{c.name}</h3>
                </div>
                <span className="grid size-11 shrink-0 place-items-center rounded-md bg-fg text-bg transition-all group-hover:bg-accent group-hover:text-on-accent">
                  <ArrowRightIcon width={18} height={18} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ═════════ DEALS ═════════ */}
      {deals.length > 0 && (
        <section id="deals" className="mx-auto max-w-[90rem] px-5 pt-28 md:px-10">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="eyebrow">Made for sharing</p>
              <h2 className="mt-3 text-giant">
                Feed the <span className="text-accent">whole squad</span>
              </h2>
            </div>
            <LinkButton href="/menu#deals" variant="outline">All deals</LinkButton>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {deals.map((d, i) => (
              <DealCard key={d.id} item={d} featured={i === 0} />
            ))}
          </div>
        </section>
      )}

      {/* ═════════ SMART DINING TEASER ═════════ */}
      <section className="mx-auto max-w-[90rem] px-5 pt-28 md:px-10">
        <div className="relative grid overflow-hidden rounded-card border border-line bg-surface lg:grid-cols-[1.1fr_1fr]">
          <div className="relative z-10 p-8 md:p-14">
            <p className="eyebrow">Dining in · coming soon</p>
            <h2 className="mt-3 text-6xl md:text-7xl">Scan it. Order it. Watch it cook.</h2>
            <p className="mt-6 max-w-lg text-lg text-muted">
              Every table gets its own QR. Join our Wi-Fi in one tap, order together from your phones, and follow your food live from
              the fire to your table.
            </p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {["One-tap Wi-Fi", "Shared table cart", "Live kitchen tracking", "Call waiter & split bill"].map((f) => (
                <li key={f} className="flex items-center gap-3 font-semibold">
                  <span className="grid size-6 place-items-center rounded-md bg-accent text-xs text-on-accent">✓</span>
                  {f}
                </li>
              ))}
            </ul>
          </div>

          {/* Live ticket mock-up */}
          <div className="relative flex items-center justify-center border-t border-line bg-bg p-8 lg:border-l lg:border-t-0">
            <div aria-hidden className="absolute size-80 rounded-full bg-accent/20 blur-3xl" />
            <div className="relative w-full max-w-sm rotate-2 rounded-card border border-line bg-raised p-6 shadow-pop">
              <div className="flex items-center justify-between">
                <span className="font-display text-3xl">Table 04</span>
                <span className="rounded-md bg-ok/15 px-2 py-1 text-xs font-bold uppercase tracking-widest text-ok">Live</span>
              </div>
              <p className="mt-1 text-sm text-muted">Order LG-1042 · 3 guests</p>
              <div className="mt-5 h-2 overflow-hidden rounded-full bg-line">
                <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-accent to-accent-2" />
              </div>
              <ul className="mt-5 space-y-3 text-sm">
                {[
                  ["Large Peri-Peri pizza", "In the oven", "text-accent-2"],
                  ["2 × Classic Thunder", "Ready", "text-ok"],
                  ["Masala fries", "Ready", "text-ok"],
                ].map(([n, s, c]) => (
                  <li key={n} className="flex justify-between gap-4 border-b border-line/70 pb-3 last:border-0">
                    <span>{n}</span>
                    <span className={`font-bold ${c}`}>{s}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 font-display text-2xl">
                At your table in <span className="text-accent">~8 min</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ═════════ CROSSOVER → BREW ═════════ */}
      <section className="mx-auto max-w-[90rem] px-5 pt-28 md:px-10">
        <Link href="/brew" className="group relative grid overflow-hidden rounded-card bg-[#f3eadc] text-[#2a1810] md:grid-cols-[1.3fr_1fr]">
          <div className="p-8 md:p-14">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#c9773c]">Meanwhile, next door…</p>
            <p className="mt-4 font-brew text-5xl font-medium leading-none tracking-tight md:text-7xl">
              Save room for <em className="italic text-[#c9773c]">something sweet.</em>
            </p>
            <p className="mt-5 max-w-md text-lg text-[#806654]">
              Lattes, bubble tea, ice-cream shakes and our signature bubble waffle at Love n&apos; Brew.
            </p>
            <span className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#3a2115] px-6 py-3 font-bold text-[#f8f1e6] transition-transform group-hover:translate-x-1">
              ☕ Visit Love n&apos; Brew <ArrowRightIcon width={18} height={18} />
            </span>
          </div>
          <div className="relative min-h-72">
            <Image src="/uploads/milk-bubble-tea.jpeg" alt="Rainbow of milk bubble teas" fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
          </div>
        </Link>
      </section>

      {/* ═════════ VISIT ═════════ */}
      <section className="mx-auto grid max-w-[90rem] gap-5 px-5 py-28 md:grid-cols-[1.4fr_1fr_1fr] md:px-10">
        <h2 className="text-giant">Come hungry.</h2>
        <div className="rounded-card border border-line bg-surface p-7">
          <PinIcon className="text-accent" />
          <p className="mt-4 font-bold">{settings.address}</p>
          <a href={`https://www.google.com/maps/search/?api=1&query=${settings.latitude},${settings.longitude}`} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-bold uppercase tracking-widest text-accent hover:text-accent-2">
            Directions →
          </a>
        </div>
        <div className="rounded-card border border-line bg-surface p-7">
          <ClockIcon className="text-accent" />
          <p className="mt-4 font-bold">{settings.hours}</p>
          <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="mt-3 inline-block text-sm font-bold uppercase tracking-widest text-accent hover:text-accent-2">
            Call {settings.phone}
          </a>
        </div>
      </section>
    </>
  );
}
