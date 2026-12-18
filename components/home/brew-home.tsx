import Image from "next/image";
import Link from "next/link";
import { MenuCard } from "@/components/menu/menu-card";
import { OpenItem } from "@/components/menu/open-item";
import { LinkButton } from "@/components/ui/button";
import { CircleText } from "@/components/ui/circle-text";
import { ArrowRightIcon, ClockIcon, PinIcon } from "@/components/ui/icons";
import { getMenu, getSettings } from "@/lib/menu";
import { formatPKR, startingPrice } from "@/lib/pricing";
import type { MenuItem } from "@/lib/types";

/** Pastel swatch for each bubble-tea / shake flavour. */
const FLAVOUR_COLOURS: [RegExp, string][] = [
  [/mango|pineapple|butter ?scotch/i, "#f5b83d"],
  [/taro|blueberry|grape/i, "#b8a2e6"],
  [/straw|rasp|cheese/i, "#f08fa8"],
  [/peach|caramel/i, "#f4a77c"],
  [/apple|honeydew|pista|mint|kulfa/i, "#9cc17c"],
  [/coconut|banana|vanilla/i, "#efe0b4"],
  [/choc/i, "#8a5a3c"],
  [/redbull|cotton/i, "#8fc4ee"],
];
const swatch = (name: string) => FLAVOUR_COLOURS.find(([re]) => re.test(name))?.[1] ?? "#e3d4bf";

const BOBA = Array.from({ length: 9 }, (_, i) => ({
  left: 8 + ((i * 29) % 84),
  top: 10 + ((i * 41) % 80),
  size: 10 + (i % 3) * 6,
  delay: (i * 0.6) % 4,
}));

export async function BrewHome() {
  const [menu, settings] = await Promise.all([getMenu(), getSettings()]);
  const drinks = menu.find((c) => c.slug === "drinks")?.items ?? [];
  const scoops = menu.find((c) => c.slug === "ice-cream")?.items ?? [];
  const waffle = menu.find((c) => c.slug === "desserts")?.items[0];

  const byName = (n: string) => drinks.find((d) => d.name === n);
  const bubbleTeas = [byName("Bubble Tea"), byName("Milk Bubble Tea")].filter((d): d is MenuItem => !!d);
  const flavourWall = bubbleTeas.flatMap((item) =>
    (item.modifierGroups.find((g) => g.kind === "flavor")?.options ?? []).map((o) => ({ item, flavour: o.label })),
  );
  const pour = drinks.filter((d) => d.image).slice(0, 10);
  const spotlight = byName("Milk Bubble Tea");

  return (
    <>
      {/* ═════════ HERO ═════════ */}
      <section className="relative isolate overflow-hidden pt-18">
        <div aria-hidden className="absolute inset-0 -z-10">
          <div className="absolute -left-32 top-24 size-[28rem] rounded-full bg-taro/40 blur-[110px]" />
          <div className="absolute right-[-8rem] top-[-6rem] size-[30rem] rounded-full bg-mango/35 blur-[120px]" />
          <div className="absolute bottom-[-10rem] left-1/3 size-[26rem] rounded-full bg-matcha/30 blur-[120px]" />
        </div>

        <div className="mx-auto grid min-h-[calc(100svh-4.5rem)] max-w-[90rem] items-center gap-14 px-5 pb-16 pt-6 md:px-10 lg:grid-cols-[1.15fr_1fr]">
          <div className="animate-rise">
            <p className="eyebrow">Love n&apos; Brew · Coffee &amp; sweets</p>
            <h1 className="mt-6 text-giant">
              Slow sips &amp; <em className="text-accent-2">sweet</em> little moments.
            </h1>
            <p className="mt-7 max-w-lg text-lg leading-relaxed text-muted md:text-xl">
              Hand-pulled espresso, chewy-pearl bubble tea, thick ice-cream shakes and a waffle you&apos;ll come back for. Pull up a
              chair, we&apos;re open till late.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <LinkButton href="/brew/menu" size="lg">
                Order a drink <ArrowRightIcon width={18} height={18} />
              </LinkButton>
              <LinkButton href="/brew/menu#ice-cream" size="lg" variant="outline">
                See the scoops
              </LinkButton>
            </div>
            <div className="mt-12 flex flex-wrap gap-2">
              {["Hot coffee", "Iced coffee", "Bubble tea", "Shakes", "Ice cream", "Waffles"].map((t, i) => (
                <span
                  key={t}
                  className="rounded-full border border-line bg-surface/70 px-4 py-2 text-sm font-semibold backdrop-blur"
                  style={{ boxShadow: `inset 0 -3px 0 ${["#c9773c", "#8fc4ee", "#b8a2e6", "#f08fa8", "#f5b83d", "#9cc17c"][i]}` }}
                >
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            {/* steam */}
            <svg aria-hidden viewBox="0 0 120 80" className="absolute -top-10 left-1/2 z-20 w-32 -translate-x-1/2 text-fg/40">
              {[20, 55, 90].map((x, i) => (
                <path
                  key={x}
                  d={`M${x} 75 C ${x - 12} 55, ${x + 12} 40, ${x} 20 S ${x - 6} 0, ${x} -5`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="animate-steam"
                  style={{ animationDelay: `${i * 0.6}s` }}
                />
              ))}
            </svg>
            <div className="arch relative aspect-[4/5] overflow-hidden bg-fg shadow-pop">
              <Image src="/uploads/hot-latte.jpeg" alt="Hot latte with heart latte art" fill priority sizes="(max-width: 1024px) 90vw, 40vw" className="object-cover" />
            </div>
            <CircleText text="freshly brewed · made with love · " className="absolute -left-6 bottom-16 size-32 rounded-full bg-bg text-accent shadow-card md:-left-12 md:size-36">
              <span className="text-3xl" aria-hidden>☕</span>
            </CircleText>
            {spotlight && (
              <OpenItem
                item={spotlight}
                className="absolute -right-3 top-12 flex animate-float items-center gap-3 rounded-full bg-raised py-2 pl-2 pr-5 text-left shadow-pop md:-right-8 [--r:3deg]"
              >
                <span className="relative size-12 overflow-hidden rounded-full bg-fg">
                  {spotlight.image && <Image src={spotlight.image} alt="" fill sizes="48px" className="object-cover" />}
                </span>
                <span>
                  <span className="block text-xs text-muted">Most loved</span>
                  <span className="block font-bold">{spotlight.name}</span>
                  <span className="block text-sm font-semibold text-accent-2">{formatPKR(startingPrice(spotlight))}</span>
                </span>
              </OpenItem>
            )}
          </div>
        </div>
      </section>

      {/* ═════════ TODAY'S POUR ═════════ */}
      <section className="pt-20">
        <div className="mx-auto flex max-w-[90rem] flex-wrap items-end justify-between gap-6 px-5 md:px-10">
          <div>
            <p className="eyebrow">Today&apos;s pour</p>
            <h2 className="mt-3 text-6xl md:text-7xl">
              Hot, iced &amp; <em>everything nice</em>
            </h2>
          </div>
          <Link href="/brew/menu#drinks" className="inline-flex items-center gap-2 font-semibold hover:text-accent-2">
            All drinks <ArrowRightIcon width={18} height={18} />
          </Link>
        </div>
        <div className="no-scrollbar mt-12 flex snap-x snap-mandatory gap-6 overflow-x-auto px-5 pb-8 md:px-10 [scroll-padding-inline:1.25rem] md:[scroll-padding-inline:2.5rem]">
          {pour.map((item) => (
            <div key={item.id} className="w-[64vw] shrink-0 snap-start sm:w-[260px]">
              <MenuCard item={item} />
            </div>
          ))}
        </div>
      </section>

      {/* ═════════ BUBBLE WALL ═════════ */}
      {flavourWall.length > 0 && (
        <section className="mx-auto max-w-[90rem] px-5 pt-24 md:px-10">
          <div className="relative overflow-hidden rounded-card bg-fg p-8 text-bg md:p-16">
            {BOBA.map((b, i) => (
              <span
                key={i}
                aria-hidden
                className="absolute animate-float rounded-full bg-bg/10"
                style={{ left: `${b.left}%`, top: `${b.top}%`, width: b.size, height: b.size, animationDelay: `${b.delay}s` }}
              />
            ))}
            <div className="relative grid gap-12 lg:grid-cols-[1fr_1.3fr] lg:items-center">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.25em] text-mango">Pick your bubble</p>
                <h2 className="mt-3 text-6xl md:text-7xl">
                  {flavourWall.length} flavours. <em className="text-taro">One</em> straw.
                </h2>
                <p className="mt-5 max-w-md text-lg text-bg/70">
                  Fruity tea or creamy milk tea, loaded with chewy tapioca pearls. Tap a flavour to make it yours.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {flavourWall.map(({ item, flavour }) => (
                  <OpenItem
                    key={`${item.id}-${flavour}`}
                    item={item}
                    label={`${item.name}: ${flavour}`}
                    className="group flex items-center gap-2 rounded-full bg-bg/10 py-2 pl-2 pr-4 font-semibold text-bg transition-all hover:-translate-y-0.5 hover:bg-bg hover:text-fg"
                  >
                    <span className="size-6 rounded-full ring-2 ring-bg/20" style={{ background: swatch(flavour) }} />
                    {flavour}
                    <span className="text-xs font-normal opacity-60">{item.name.includes("Milk") ? "milk" : "fruit"}</span>
                  </OpenItem>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ═════════ SCOOPS ═════════ */}
      {scoops.length > 0 && (
        <section id="scoops" className="mx-auto max-w-[90rem] px-5 pt-24 md:px-10">
          <div className="text-center">
            <p className="eyebrow">The scoop shop</p>
            <h2 className="mt-3 text-6xl md:text-7xl">
              One, two <em>or three?</em>
            </h2>
            <p className="mt-4 text-muted">Single, double or triple. Every scoop from {formatPKR(Math.min(...scoops.map(startingPrice)))}.</p>
          </div>
          <div className="mt-14 grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-5">
            {scoops.map((s) => (
              <OpenItem key={s.id} item={s} className="group text-center">
                <span className="relative mx-auto block aspect-square w-full max-w-48 overflow-hidden rounded-full bg-fg shadow-card ring-8 transition-transform duration-500 group-hover:-translate-y-2 group-hover:rotate-3" style={{ ["--tw-ring-color" as string]: `${swatch(s.name)}66` }}>
                  {s.image && <Image src={s.image} alt={`${s.name} ice cream`} fill sizes="200px" className="object-cover" />}
                </span>
                <span className="mt-5 block font-display text-2xl font-medium">{s.name}</span>
                <span className="text-sm text-muted">
                  {s.tag} · from <span className="font-semibold text-accent-2">{formatPKR(startingPrice(s))}</span>
                </span>
              </OpenItem>
            ))}
          </div>
        </section>
      )}

      {/* ═════════ WAFFLE SPOTLIGHT ═════════ */}
      {waffle && (
        <section className="mx-auto grid max-w-[90rem] items-center gap-12 px-5 pt-28 md:px-10 lg:grid-cols-2">
          <div className="relative">
            <div aria-hidden className="absolute inset-6 -rotate-6 rounded-[3rem] bg-berry/40" />
            <div className="relative aspect-square overflow-hidden rounded-[3rem] bg-fg shadow-pop">
              {waffle.image && <Image src={waffle.image} alt="Bubble waffle with ice cream" fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />}
            </div>
          </div>
          <div>
            <p className="eyebrow">Signature</p>
            <h2 className="mt-3 text-6xl md:text-8xl">
              The <em className="text-accent-2">bubble</em> waffle
            </h2>
            <p className="mt-6 max-w-md text-lg text-muted">{waffle.description}</p>
            <p className="mt-6 text-sm text-muted">
              {waffle.modifierGroups.find((g) => g.kind === "flavor")?.options.length ?? 0} flavours to choose from
            </p>
            <div className="mt-8 flex items-center gap-6">
              <span className="font-display text-5xl">{formatPKR(startingPrice(waffle))}</span>
              <OpenItem item={waffle} className="inline-flex h-14 items-center gap-2 rounded-full bg-accent px-8 font-bold text-on-accent transition-transform hover:scale-105">
                Make mine
              </OpenItem>
            </div>
          </div>
        </section>
      )}

      {/* ═════════ CROSSOVER → GRILL ═════════ */}
      <section className="mx-auto max-w-[90rem] px-5 pt-28 md:px-10">
        <Link href="/" className="group relative grid overflow-hidden rounded-card bg-[#0b0908] text-[#f7efe5] md:grid-cols-[1fr_1.2fr]">
          <div className="relative min-h-72">
            <Image src="/uploads/beef-pizza.jpg" alt="Beef pizza" fill sizes="(max-width: 768px) 100vw, 45vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
          </div>
          <div className="p-8 md:p-14">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#ff4d1a]">Hungry for more?</p>
            <p className="mt-4 font-grill text-6xl uppercase leading-[0.9] md:text-8xl">
              Fire up <span className="text-[#ff4d1a]">the grill</span>
            </p>
            <p className="mt-5 max-w-md text-lg text-[#a8978a]">Pizzas, smash burgers, broast and squad deals from our kitchen next door. Same order, same cart.</p>
            <span className="mt-8 inline-flex items-center gap-2 rounded-[10px] bg-[#ff4d1a] px-6 py-3 font-bold uppercase tracking-widest text-[#0b0908] transition-transform group-hover:translate-x-1">
              🔥 Love n&apos; Grill <ArrowRightIcon width={18} height={18} />
            </span>
          </div>
        </Link>
      </section>

      {/* ═════════ VISIT ═════════ */}
      <section className="mx-auto grid max-w-[90rem] gap-5 px-5 py-28 md:grid-cols-[1.4fr_1fr_1fr] md:px-10">
        <h2 className="text-6xl md:text-7xl">
          Your table&apos;s <em className="text-accent-2">ready.</em>
        </h2>
        <div className="rounded-card bg-surface p-7 shadow-card">
          <PinIcon className="text-accent-2" />
          <p className="mt-4 font-semibold">{settings.address}</p>
          <a href={`https://www.google.com/maps/search/?api=1&query=${settings.latitude},${settings.longitude}`} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-bold text-accent-2 hover:text-accent">
            Get directions →
          </a>
        </div>
        <div className="rounded-card bg-surface p-7 shadow-card">
          <ClockIcon className="text-accent-2" />
          <p className="mt-4 font-semibold">{settings.hours}</p>
          <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="mt-3 inline-block text-sm font-bold text-accent-2 hover:text-accent">
            Call {settings.phone}
          </a>
        </div>
      </section>
    </>
  );
}
