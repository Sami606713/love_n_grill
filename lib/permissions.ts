/**
 * Who can do what. Screens and buttons are shown from these permissions, and
 * every server action checks them again (hiding a button is not security).
 */
export type Role = "admin" | "manager" | "chef" | "waiter";

export type Permission =
  | "kitchen.view" // open the kitchen screen
  | "orders.accept" // accept / reject new orders
  | "orders.cook" // move items to cooking / ready
  | "orders.handover" // served / picked up / out for delivery / delivered
  | "menu.soldout" // mark items sold out
  | "service.resolve" // answer waiter / water / bill requests
  | "tables.close" // close a table visit after payment
  | "tables.manage" // add / edit tables, codes, QR, print stands
  | "wifi.manage" // guest Wi-Fi settings
  | "staff.manage" // add / edit chefs, waiters, managers
  | "staff.manage_admins" // add / edit admins
  | "reports.view" // dashboard, sales and revenue reports
  | "menu.manage" // add, edit and hide dishes, prices and photos
  | "orders.manage" // order history: mark paid, cancel, receipts
  | "settings.manage" // opening hours, online-order pause, delivery zones, tax, contact info
  | "payments.confirm"; // counter: confirm cash / card table payments, print receipts

const ALL: Permission[] = [
  "kitchen.view",
  "orders.accept",
  "orders.cook",
  "orders.handover",
  "menu.soldout",
  "service.resolve",
  "tables.close",
  "tables.manage",
  "wifi.manage",
  "staff.manage",
  "staff.manage_admins",
  "reports.view",
  "menu.manage",
  "orders.manage",
  "settings.manage",
  "payments.confirm",
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: ALL,
  manager: ALL.filter((p) => p !== "staff.manage_admins"),
  chef: ["kitchen.view", "orders.accept", "orders.cook", "menu.soldout"],
  waiter: ["kitchen.view", "orders.handover", "service.resolve", "tables.close", "payments.confirm"],
};

export const ROLE_INFO: Record<Role, { label: string; description: string }> = {
  admin: { label: "Admin", description: "Full access: dashboard, sales reports, kitchen, tables & QR, Wi-Fi, staff and other admins." },
  manager: { label: "Manager", description: "Everything except adding or changing admins." },
  chef: { label: "Chef", description: "Kitchen: accept orders, cook items, mark items sold out." },
  waiter: { label: "Waiter", description: "Serve ready orders, answer customer requests, take table payments, close table visits." },
};

export const can = (role: Role, permission: Permission) => ROLE_PERMISSIONS[role].includes(permission);

/** Where each role lands after signing in. */
export const homeFor = (role: Role) => (can(role, "reports.view") ? "/admin" : "/kitchen");
