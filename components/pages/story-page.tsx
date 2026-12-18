import Image from "next/image";
import { LinkButton } from "@/components/ui/button";
import { href, type BrandId } from "@/lib/brand";
import { cn } from "@/lib/utils";

// TODO(owner): replace with the real founding story, year and team photos.
const content = {
  grill: {
    eyebrow: "Our story",
    images: ["/uploads/chicken-tiva.jpg", "/uploads/bbq-wings.jpg", "/uploads/injected-broast-3pcs.jpeg"],
    pillars: [
      { title: "Made fresh daily", body: "Dough, sauces and marinades are prepared in our kitchen every day. Nothing sits around waiting for you." },
      { title: "Real heat", body: "Pizzas from a blazing oven, patties seared on the grill, broast injected and fried to order." },
      { title: "Served like family", body: "Big portions, fair prices and a table where everyone, from kids to grandparents, finds something they love." },
    ],
  },
  brew: {
    eyebrow: "Love n' Brew",
    images: ["/uploads/cappuccino.jpeg", "/uploads/bubble-tea.jpeg", "/uploads/icecream-shakes.jpeg"],
    pillars: [
      { title: "Pulled with care", body: "Every espresso shot is pulled to order, then turned into lattes, cappuccinos and iced coffees." },
      { title: "Pearls & play", body: "Fruity teas, creamy milk teas and thick shakes in more flavours than you can try in one visit." },
      { title: "Sweet endings", body: "Scoops, cheesecake ice cream and the bubble waffle: the reason dessert is never optional here." },
    ],
  },
};

export function StoryPage({ brand }: { brand: BrandId }) {
  const c = content[brand];
  return (
    <>
      <section className="relative overflow-hidden pt-32">
        <div aria-hidden className={cn("absolute left-1/2 top-16 size-[36rem] -translate-x-1/2 rounded-full blur-[120px]", brand === "grill" ? "bg-accent/20" : "bg-taro/40")} />
        <div className="relative mx-auto max-w-5xl px-5 pb-20 text-center md:px-10">
          <p className="eyebrow">{c.eyebrow}</p>
          {brand === "grill" ? (
            <h1 className="mt-5 text-mega">
              Fire &amp; <span className="text-accent">love</span>
            </h1>
          ) : (
            <h1 className="mt-5 text-giant">
              A little café with a <em className="text-accent-2">big</em> sweet tooth.
            </h1>
          )}
          <p className="mx-auto mt-8 max-w-2xl text-xl leading-relaxed text-fg/75">
            {brand === "grill"
              ? "Love n' Grill was born on G.T. Road in Pandak with a simple idea: Haripur deserves food cooked with real heat, made fresh every day and served with the warmth of a family table."
              : "Love n' Brew is the calm corner of Love n' Grill: a place for a proper coffee, a late-night bubble tea or a waffle shared with someone you like."}
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-[90rem] gap-5 px-5 md:grid-cols-3 md:px-10">
        {c.images.map((src, i) => (
          <div
            key={src}
            className={cn("relative aspect-[4/5] overflow-hidden bg-fg", brand === "brew" ? "arch shadow-card" : "rounded-card border border-line", i === 1 && "md:-mt-12")}
          >
            <Image src={src} alt="" fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-[90rem] px-5 py-24 md:px-10">
        <div className="grid gap-5 md:grid-cols-3">
          {c.pillars.map((p, i) => (
            <div key={p.title} className={cn("rounded-card bg-surface p-8", brand === "grill" ? "border border-line" : "shadow-card")}>
              <span className={cn("font-display text-6xl", brand === "grill" ? "text-accent" : "italic text-accent-2")}>0{i + 1}</span>
              <h2 className="mt-4 text-4xl">{p.title}</h2>
              <p className="mt-3 text-muted">{p.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-16 text-center">
          <LinkButton href={href(brand, "/menu")} size="lg">
            Taste it for yourself
          </LinkButton>
        </div>
      </section>
    </>
  );
}
