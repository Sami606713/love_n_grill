import type { WeekHours } from "@/lib/hours";
export type Variant = { id: number; label: string; price: number };

export type ModifierOption = {
  id: number;
  label: string;
  price: number;
  variantPrices: Record<string, number> | null;
};

export type ModifierGroup = {
  id: number;
  kind: "addon" | "flavor";
  name: string;
  minSelect: number;
  maxSelect: number | null;
  options: ModifierOption[];
};

export type MenuItem = {
  id: number;
  slug: string;
  categorySlug: string;
  stationId: number | null;
  name: string;
  nameUr: string | null;
  description: string;
  image: string | null;
  tag: string | null;
  basePrice: number | null;
  prepMinutes: number;
  isPopular: boolean;
  isSpicy: boolean;
  isAvailable: boolean;
  variants: Variant[];
  modifierGroups: ModifierGroup[];
};

export type MenuCategory = {
  id: number;
  slug: string;
  name: string;
  nameUr: string | null;
  icon: string | null;
  items: MenuItem[];
};

export type RestaurantSettings = {
  name: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  hours: string;
  latitude: string | null;
  longitude: string | null;
  instagram: string | null;
  tiktok: string | null;
  taxPercent: number;
  acceptingOrders: boolean;
  /** ISO time; online orders reopen on their own after it. */
  pausedUntil: string | null;
  openingHours: WeekHours | null;
};

export type DeliveryZone = { id: number; name: string; fee: number; minOrder: number };

/** A line in the customer's cart (kept in the browser). */
export type CartLine = {
  key: string;
  itemId: number;
  slug: string;
  name: string;
  image: string | null;
  variantId: number | null;
  variantLabel: string | null;
  modifierIds: number[];
  modifierLabels: string[];
  unitPrice: number;
  quantity: number;
  note: string;
};
