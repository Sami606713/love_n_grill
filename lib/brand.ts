/**
 * Two brands, one restaurant, one kitchen, one cart.
 *  - Love n' Grill: the food side (pizza, burgers, broast…)
 *  - Love n' Brew: the café side (coffee, bubble tea, shakes, ice cream, waffles)
 */
export type BrandId = "grill" | "brew";

export type Brand = {
  id: BrandId;
  name: string;
  short: string;
  /** URL prefix for this brand's pages ("" for grill, "/brew" for brew). */
  base: string;
  /** Menu category slugs that belong to this brand. */
  categories: string[] | "rest";
  tagline: string;
  switchLabel: string;
  switchEmoji: string;
};

export const BREW_CATEGORIES = ["drinks", "ice-cream", "desserts"];

export const BRANDS: Record<BrandId, Brand> = {
  grill: {
    id: "grill",
    name: "Love n' Grill",
    short: "Grill",
    base: "",
    categories: "rest",
    tagline: "Pizzas, burgers, broast & deals, forged in fire.",
    switchLabel: "Grill",
    switchEmoji: "🔥",
  },
  brew: {
    id: "brew",
    name: "Love n' Brew",
    short: "Brew",
    base: "/brew",
    categories: BREW_CATEGORIES,
    tagline: "Coffee, bubble tea, shakes & sweet little things.",
    switchLabel: "Brew",
    switchEmoji: "☕",
  },
};

export const otherBrand = (id: BrandId) => BRANDS[id === "grill" ? "brew" : "grill"];

/** Build a link inside a brand, e.g. href("brew", "/menu") → "/brew/menu". */
export const href = (id: BrandId, path: string) => {
  const base = BRANDS[id].base;
  if (path === "/") return base || "/";
  return `${base}${path}`;
};

export function belongsTo(id: BrandId, categorySlug: string) {
  const inBrew = BREW_CATEGORIES.includes(categorySlug);
  return id === "brew" ? inBrew : !inBrew;
}

/** Map the current path to the same page in the other brand. */
export function counterpartPath(pathname: string, from: BrandId) {
  const to = otherBrand(from).id;
  const stripped = from === "brew" ? pathname.replace(/^\/brew/, "") || "/" : pathname;
  // Tracking pages belong to an order; send people to the other brand's home instead.
  if (stripped.startsWith("/track") || stripped.startsWith("/checkout")) return href(to, "/");
  return href(to, stripped);
}
