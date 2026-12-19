import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/* ───────────── Enums ───────────── */

export const orderTypeEnum = pgEnum("order_type", ["dine_in", "takeaway", "delivery"]);

export const orderStatusEnum = pgEnum("order_status", [
  "placed",
  "accepted",
  "preparing",
  "ready",
  "served",
  "picked_up",
  "out_for_delivery",
  "completed",
  "rejected",
  "cancelled",
]);

export const paymentMethodEnum = pgEnum("payment_method", ["cash", "card", "jazzcash", "easypaisa", "bank"]);
export const paymentStateEnum = pgEnum("payment_state", ["pending", "paid", "failed", "cancelled"]);
export const paymentStatusEnum = pgEnum("payment_status", ["unpaid", "pending", "paid", "refunded"]);
export const modifierGroupKindEnum = pgEnum("modifier_group_kind", ["addon", "flavor"]);
export const itemStatusEnum = pgEnum("item_status", ["queued", "cooking", "ready", "served"]);
export const staffRoleEnum = pgEnum("staff_role", ["admin", "manager", "chef", "waiter"]);
export const sessionStatusEnum = pgEnum("session_status", ["open", "closed"]);
export const serviceKindEnum = pgEnum("service_kind", ["waiter", "water", "tissues", "bill", "security"]);
export const serviceStatusEnum = pgEnum("service_status", ["open", "done"]);

/* ───────────── Settings ───────────── */

/** Single-row restaurant configuration (id is always 1). */
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  name: text("name").notNull(),
  tagline: text("tagline").notNull(),
  phone: text("phone").notNull(),
  whatsapp: text("whatsapp").notNull(),
  email: text("email").notNull(),
  address: text("address").notNull(),
  hours: text("hours").notNull(),
  latitude: text("latitude"),
  longitude: text("longitude"),
  instagram: text("instagram"),
  tiktok: text("tiktok"),
  taxPercent: integer("tax_percent").notNull().default(0),
  wifiSsid: text("wifi_ssid"),
  wifiPassword: text("wifi_password"),
  /** WPA (default), WEP or nopass. Used for the iPhone Wi-Fi profile. */
  wifiSecurity: text("wifi_security").notNull().default("WPA"),
  acceptingOrders: boolean("accepting_orders").notNull().default(true),
  /** Short pause during a rush; online orders reopen on their own after this time. */
  pausedUntil: timestamp("paused_until", { withTimezone: true }),
  /** Weekly hours, Monday first. Null = no automatic opening/closing. */
  openingHours: jsonb("opening_hours").$type<{ closed: boolean; open: string; close: string }[]>(),
});

/* ───────────── Kitchen stations ───────────── */

export const stations = pgTable("stations", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

/* ───────────── Menu ───────────── */

export const menuCategories = pgTable("menu_categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  nameUr: text("name_ur"),
  icon: text("icon"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
});

export const menuItems = pgTable(
  "menu_items",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => menuCategories.id, { onDelete: "cascade" }),
    stationId: integer("station_id").references(() => stations.id),
    /** Legacy id from the old website, e.g. "pz-ctikka". */
    code: text("code").notNull().unique(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    nameUr: text("name_ur"),
    description: text("description").notNull().default(""),
    image: text("image"),
    tag: text("tag"),
    /** Price in PKR when the item has no variants. */
    basePrice: integer("base_price"),
    prepMinutes: integer("prep_minutes").notNull().default(10),
    isPopular: boolean("is_popular").notNull().default(false),
    isSpicy: boolean("is_spicy").notNull().default(false),
    /** false = sold out ("86"). */
    isAvailable: boolean("is_available").notNull().default(true),
    /** Removed from the menu by an admin. Kept (not deleted) so past orders stay intact. */
    isHidden: boolean("is_hidden").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("menu_items_category_idx").on(t.categoryId)],
);

export const itemVariants = pgTable("item_variants", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id")
    .notNull()
    .references(() => menuItems.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  price: integer("price").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const modifierGroups = pgTable("modifier_groups", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id")
    .notNull()
    .references(() => menuItems.id, { onDelete: "cascade" }),
  kind: modifierGroupKindEnum("kind").notNull(),
  name: text("name").notNull(),
  minSelect: integer("min_select").notNull().default(0),
  maxSelect: integer("max_select"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const modifiers = pgTable("modifiers", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id")
    .notNull()
    .references(() => modifierGroups.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  price: integer("price").notNull().default(0),
  /** Optional price per variant label, e.g. { "Small": 110, "Large": 310 }. */
  variantPrices: jsonb("variant_prices").$type<Record<string, number>>(),
  sortOrder: integer("sort_order").notNull().default(0),
});

/* ───────────── Delivery ───────────── */

export const deliveryZones = pgTable("delivery_zones", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  fee: integer("fee").notNull().default(0),
  minOrder: integer("min_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
});

/* ───────────── Tables (QR dining, used from Phase 2) ───────────── */

export const diningTables = pgTable("dining_tables", {
  id: serial("id").primaryKey(),
  number: integer("number").notNull().unique(),
  area: text("area"),
  seats: integer("seats").notNull().default(4),
  /** Random public code printed in the QR. Never expose the numeric id. */
  qrCode: text("qr_code").notNull().unique(),
  pin: text("pin"),
  isActive: boolean("is_active").notNull().default(true),
});

/* ───────────── Staff ───────────── */

export const staff = pgTable("staff", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  /** Stored lowercase. */
  email: text("email").notNull().unique(),
  role: staffRoleEnum("role").notNull(),
  /** scrypt hash (see lib/password.ts). The password itself is never stored. */
  passwordHash: text("password_hash").notNull(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ───────────── Dine-in visits ───────────── */

/** One visit to a table: opened at the first scan, closed by staff after the bill. */
export const diningSessions = pgTable(
  "dining_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tableId: integer("table_id")
      .notNull()
      .references(() => diningTables.id),
    status: sessionStatusEnum("status").notNull().default("open"),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [
    index("dining_sessions_table_idx").on(t.tableId, t.status),
    // At most one open visit per table.
    uniqueIndex("dining_sessions_one_open_idx").on(t.tableId).where(sql`status = 'open'`),
  ],
);

/** A phone that joined a visit. Identified by a signed cookie. */
export const sessionGuests = pgTable("session_guests", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => diningSessions.id),
  name: text("name").notNull(),
  color: text("color").notNull(),
  /** Set once this phone has entered the correct table code. */
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** The shared table cart. Lines are removed once sent to the kitchen. */
export const sessionCartItems = pgTable("session_cart_items", {
  id: serial("id").primaryKey(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => diningSessions.id),
  guestId: uuid("guest_id")
    .notNull()
    .references(() => sessionGuests.id),
  itemId: integer("item_id")
    .notNull()
    .references(() => menuItems.id, { onDelete: "cascade" }),
  variantId: integer("variant_id"),
  modifierIds: jsonb("modifier_ids").$type<number[]>().notNull().default([]),
  quantity: integer("quantity").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serviceRequests = pgTable(
  "service_requests",
  {
    id: serial("id").primaryKey(),
    tableId: integer("table_id")
      .notNull()
      .references(() => diningTables.id),
    sessionId: uuid("session_id").references(() => diningSessions.id),
    guestId: uuid("guest_id").references(() => sessionGuests.id),
    kind: serviceKindEnum("kind").notNull(),
    status: serviceStatusEnum("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolvedBy: integer("resolved_by").references(() => staff.id),
  },
  (t) => [index("service_requests_status_idx").on(t.status)],
);

/* ───────────── Customers ───────────── */

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  phone: text("phone").notNull().unique(),
  name: text("name"),
  birthday: text("birthday"),
  points: integer("points").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ───────────── Orders ───────────── */
/*
 * Orders are permanent records. The database refuses DELETE and TRUNCATE on
 * orders, order_items and order_events (see the protect_orders migration).
 * To stop an order, set its status to "cancelled" or "rejected" instead.
 */

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Human-friendly number shown to customers and kitchen, e.g. 1042 → "LG-1042". */
    number: serial("number").notNull().unique(),
    type: orderTypeEnum("type").notNull(),
    status: orderStatusEnum("status").notNull().default("placed"),
    customerId: integer("customer_id").references(() => customers.id),
    customerName: text("customer_name").notNull(),
    /** Empty for dine-in orders placed from the table QR. */
    customerPhone: text("customer_phone"),
    address: text("address"),
    deliveryZoneId: integer("delivery_zone_id").references(() => deliveryZones.id),
    tableId: integer("table_id").references(() => diningTables.id),
    sessionId: uuid("session_id").references(() => diningSessions.id),
    notes: text("notes"),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    subtotal: integer("subtotal").notNull(),
    deliveryFee: integer("delivery_fee").notNull().default(0),
    tax: integer("tax").notNull().default(0),
    total: integer("total").notNull(),
    paymentMethod: paymentMethodEnum("payment_method").notNull().default("cash"),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("unpaid"),
    etaMinutes: integer("eta_minutes"),
    /** Prevents duplicate orders when a customer taps "Place order" twice. */
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("orders_idempotency_idx").on(t.idempotencyKey),
    index("orders_status_idx").on(t.status),
    index("orders_created_idx").on(t.createdAt),
  ],
);

export type OrderModifierSnapshot = { groupName: string; label: string; price: number };

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    itemId: integer("item_id").references(() => menuItems.id, { onDelete: "set null" }),
    stationId: integer("station_id").references(() => stations.id),
    /** Snapshots so old orders stay correct after menu edits. */
    name: text("name").notNull(),
    variantLabel: text("variant_label"),
    modifiers: jsonb("modifiers").$type<OrderModifierSnapshot[]>().notNull().default([]),
    unitPrice: integer("unit_price").notNull(),
    quantity: integer("quantity").notNull(),
    lineTotal: integer("line_total").notNull(),
    note: text("note"),
    status: itemStatusEnum("status").notNull().default("queued"),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: serial("id").primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    status: orderStatusEnum("status").notNull(),
    actor: text("actor").notNull().default("system"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId)],
);

/* ───────────── Table payments (dine-in bill) ───────────── */

/**
 * One payment for a table visit's bill. Created as "pending" when the guest
 * picks a method; becomes "paid" only when staff confirm (cash / card) or the
 * payment gateway's server confirms (JazzCash / Easypaisa / bank). Never from
 * the guest's phone alone.
 */
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Receipt number shown to the guest, e.g. 1001 → "R-1001". */
    number: serial("number").notNull().unique(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => diningSessions.id),
    tableId: integer("table_id")
      .notNull()
      .references(() => diningTables.id),
    orderIds: jsonb("order_ids").$type<string[]>().notNull(),
    subtotal: integer("subtotal").notNull(),
    tax: integer("tax").notNull().default(0),
    amount: integer("amount").notNull(),
    method: paymentMethodEnum("method").notNull(),
    status: paymentStateEnum("status").notNull().default("pending"),
    /** "counter" (staff confirm) or the gateway's name, e.g. "demo". */
    provider: text("provider").notNull(),
    providerRef: text("provider_ref"),
    confirmedBy: text("confirmed_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    /** Set by the counter screen that printed the receipt, so it prints once. */
    printedAt: timestamp("printed_at", { withTimezone: true }),
  },
  (t) => [
    index("payments_session_idx").on(t.sessionId),
    index("payments_status_idx").on(t.status, t.createdAt),
    // At most one payment in progress per visit.
    uniqueIndex("payments_one_pending_idx").on(t.sessionId).where(sql`status = 'pending'`),
  ],
);
