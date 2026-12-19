import type { StaffUser } from "@/lib/auth";
import { ROLE_INFO, can, type Permission } from "@/lib/permissions";
import { Sidebar, type NavGroup } from "@/components/staff/sidebar";
import type { NavIcon } from "@/components/staff/nav-icons";

export type Section = "dashboard" | "reports" | "orders" | "kitchen" | "menu" | "tables" | "print" | "staff" | "settings" | "counter" | "account";

type Item = { key: Section | string; href: string; label: string; icon: NavIcon; needs?: Permission; soon?: boolean; external?: boolean };

/** Everything that can appear in the sidebar. Each person only sees what their role allows. */
const NAV: { title: string; items: Item[] }[] = [
  {
    title: "Insights",
    items: [
      { key: "dashboard", href: "/admin", label: "Dashboard", icon: "dashboard", needs: "reports.view" },
      { key: "reports", href: "/admin/reports", label: "Sales reports", icon: "reports", needs: "reports.view" },
    ],
  },
  {
    title: "Operations",
    items: [
      { key: "kitchen", href: "/kitchen", label: "Kitchen", icon: "kitchen", needs: "kitchen.view" },
      { key: "counter", href: "/counter", label: "Counter", icon: "counter", needs: "payments.confirm" },
      { key: "orders", href: "/admin/orders", label: "Order history", icon: "orders", needs: "orders.manage" },
    ],
  },
  {
    title: "Management",
    items: [
      { key: "menu", href: "/admin/menu", label: "Menu editor", icon: "menu", needs: "menu.manage" },
      { key: "tables", href: "/admin/tables", label: "Tables & QR", icon: "tables", needs: "tables.manage" },
      { key: "print", href: "/admin/tables/print", label: "Print stands", icon: "print", needs: "tables.manage", external: true },
      { key: "staff", href: "/admin/staff", label: "Staff & roles", icon: "staff", needs: "staff.manage" },
      { key: "settings", href: "/admin/settings", label: "Settings", icon: "settings", needs: "settings.manage" },
    ],
  },
];

export function StaffShell({
  user,
  active,
  title,
  subtitle,
  actions,
  children,
  flush,
}: {
  user: StaffUser;
  active: Section;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  /** Full-bleed content (kitchen board) without the page padding. */
  flush?: boolean;
}) {
  const groups: NavGroup[] = NAV.map((g) => ({
    title: g.title,
    items: g.items
      .filter((i) => !i.needs || can(user.role, i.needs))
      .map((i) => ({ key: i.key, href: i.href, label: i.key === "kitchen" && user.role === "waiter" ? "Service" : i.label, icon: i.key === "kitchen" && user.role === "waiter" ? "service" : i.icon, soon: i.soon, external: i.external })),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="flex min-h-svh flex-1">
      <Sidebar groups={groups} active={active} user={{ name: user.name, email: user.email, role: ROLE_INFO[user.role].label }} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-bg/85 py-3 pl-16 pr-4 backdrop-blur-xl md:px-8 lg:pl-8">
          <div className="min-w-0">
            <h1 className="truncate text-xl md:text-2xl">{title}</h1>
            {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
          </div>
          {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
        <main className={flush ? "flex flex-1 flex-col" : "mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8"}>{children}</main>
      </div>
    </div>
  );
}
