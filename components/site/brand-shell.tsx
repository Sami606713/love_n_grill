import { BrandProvider } from "@/components/brand-context";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { ItemSheet } from "@/components/menu/item-sheet";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import type { BrandId } from "@/lib/brand";

/** Everything inside gets this brand's colours, fonts and shapes. */
export function BrandShell({ brand, children }: { brand: BrandId; children: React.ReactNode }) {
  return (
    <div data-brand={brand} className="flex flex-1 flex-col overflow-x-clip">
      <BrandProvider id={brand}>
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter brand={brand} />
        <ItemSheet />
        <CartDrawer />
      </BrandProvider>
    </div>
  );
}
