import Link from "next/link";
import { MenuBrowser } from "@/components/menu/menu-browser";
import { belongsTo, href, otherBrand, type BrandId } from "@/lib/brand";
import { getMenu } from "@/lib/menu";

export async function MenuPage({ brand }: { brand: BrandId }) {
  const menu = (await getMenu()).filter((c) => belongsTo(brand, c.slug));
  const other = otherBrand(brand);
  return (
    <div className="mx-auto max-w-[90rem] px-5 pb-24 pt-28 md:px-10 md:pt-32">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">Takeaway · Delivery</p>
          {brand === "grill" ? (
            <h1 className="mt-3 text-giant">
              The <span className="text-accent">menu</span>
            </h1>
          ) : (
            <h1 className="mt-3 text-giant">
              What are we <em className="text-accent-2">sipping?</em>
            </h1>
          )}
          <p className="mt-4 max-w-xl text-lg text-muted">Tap anything to pick a size, add extras and drop it in your cart.</p>
        </div>
        <Link href={href(other.id, "/menu")} className="rounded-full border border-line bg-surface px-5 py-3 text-sm font-semibold hover:border-accent">
          {other.switchEmoji} Also see the {other.name} menu →
        </Link>
      </div>
      <div className="mt-8">
        <MenuBrowser categories={menu} />
      </div>
    </div>
  );
}
