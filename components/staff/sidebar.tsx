"use client";

import { ThemeSwitch } from "@/components/staff/theme";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { signOut } from "@/app/actions/staff";
import { NAV_ICONS, type NavIcon } from "@/components/staff/nav-icons";
import { cn } from "@/lib/utils";

export type NavGroup = {
  title: string;
  items: { key: string; href: string; label: string; icon: NavIcon; soon?: boolean; external?: boolean }[];
};

const COLLAPSE_KEY = "lng-sidebar-collapsed";
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

export function Sidebar({ groups, active, user }: { groups: NavGroup[]; active: string; user: { name: string; email: string; role: string } }) {
  // Desktop: collapsible to icons (remembered). Mobile: slide-in drawer.
  const collapsed = useSyncExternalStore(subscribe, () => localStorage.getItem(COLLAPSE_KEY) === "1", () => false);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const toggleCollapse = () => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "0" : "1");
    window.dispatchEvent(new StorageEvent("storage"));
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const initials = user.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const Icon = (name: NavIcon) => NAV_ICONS[name];
  const mini = collapsed && !open;

  return (
    <>
      {/* Mobile menu button (sits in the page header) */}
      <button
        onClick={() => setOpen(true)}
        className="fixed left-3 top-3 z-30 grid size-10 place-items-center rounded-btn border border-line bg-surface lg:hidden print:hidden"
        aria-label="Open menu"
      >
        {Icon("menuOpen")({})}
      </button>
      {open && <button className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu" />}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-line bg-surface transition-[width,transform] duration-300 print:hidden",
          "lg:sticky lg:top-0 lg:h-svh lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
          mini ? "w-[76px]" : "w-[264px]",
        )}
      >
        {/* Brand */}
        <div className={cn("flex h-16 shrink-0 items-center gap-3 border-b border-line", mini ? "justify-center px-2" : "px-5")}>
          <span className="grid size-9 shrink-0 place-items-center rounded-btn bg-accent font-bold text-on-accent">L</span>
          {!mini && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-bold">Love n&apos; Grill</span>
              <span className="block text-xs text-muted">Staff workspace</span>
            </span>
          )}
          <button onClick={() => setOpen(false)} className="ml-auto grid size-8 place-items-center rounded-md text-muted hover:text-fg lg:hidden" aria-label="Close menu">
            {Icon("close")({ width: 18, height: 18 })}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Staff">
          {groups.map((g) => (
            <div key={g.title} className="mb-5">
              {!mini && <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted/80">{g.title}</p>}
              <ul className="space-y-1">
                {g.items.map((item) => {
                  const isActive = item.key === active;
                  const cls = cn(
                    "group relative flex h-10 items-center gap-3 rounded-btn text-sm font-medium transition-colors",
                    mini ? "justify-center" : "px-3",
                    isActive ? "bg-accent/12 text-fg" : "text-muted hover:bg-fg/5 hover:text-fg",
                    item.soon && "cursor-not-allowed opacity-50 hover:bg-transparent hover:text-muted",
                  );
                  const content = (
                    <>
                      {isActive && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-accent" />}
                      <span className={cn("shrink-0", isActive && "text-accent")}>{Icon(item.icon)({})}</span>
                      {!mini && <span className="truncate">{item.label}</span>}
                      {!mini && item.soon && <span className="ml-auto rounded-full bg-fg/8 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">Soon</span>}
                      {!mini && item.external && <span className="ml-auto text-muted/60">{Icon("site")({ width: 14, height: 14 })}</span>}
                      {mini && <span className="pointer-events-none absolute left-full ml-3 hidden whitespace-nowrap rounded-md bg-raised px-2 py-1 text-xs text-fg shadow-pop group-hover:block">{item.label}</span>}
                    </>
                  );
                  return (
                    <li key={item.key}>
                      {item.soon ? (
                        <span className={cls} aria-disabled="true" title="Coming in a later phase">
                          {content}
                        </span>
                      ) : (
                        <Link href={item.href} className={cls} target={item.external ? "_blank" : undefined} aria-current={isActive ? "page" : undefined} onClick={() => setOpen(false)}>
                          {content}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <div className="mb-2">
            {!mini && <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted/80">Websites</p>}
            <ul className="space-y-1">
              {[
                { href: "/", label: "Love n' Grill site" },
                { href: "/brew", label: "Love n' Brew site" },
              ].map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noreferrer" className={cn("group relative flex h-10 items-center gap-3 rounded-btn text-sm text-muted hover:bg-fg/5 hover:text-fg", mini ? "justify-center" : "px-3")}>
                    {Icon("site")({})}
                    {!mini && l.label}
                    {mini && <span className="pointer-events-none absolute left-full ml-3 hidden whitespace-nowrap rounded-md bg-raised px-2 py-1 text-xs text-fg shadow-pop group-hover:block">{l.label}</span>}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        {/* User */}
        <div className="shrink-0 border-t border-line p-3">
          <div className="mb-2">
            <ThemeSwitch compact={mini} />
          </div>
          <Link
            href="/account"
            onClick={() => setOpen(false)}
            className={cn("flex items-center gap-3 rounded-btn p-2 hover:bg-fg/5", active === "account" && "bg-fg/5", mini && "justify-center")}
            title="My account"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-2 text-sm font-bold text-on-accent">{initials}</span>
            {!mini && (
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold">{user.name}</span>
                <span className="block truncate text-xs text-muted">{user.role}</span>
              </span>
            )}
          </Link>
          <div className={cn("mt-2 flex gap-2", mini && "flex-col")}>
            <button
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await signOut();
                  // Full reload so nothing from this session stays in memory on a shared device.
                  window.location.replace("/login");
                })
              }
              className="flex h-9 flex-1 items-center justify-center gap-2 rounded-btn border border-line text-sm text-muted hover:border-danger/60 hover:text-danger disabled:opacity-50"
              title="Sign out"
            >
              {Icon("logout")({ width: 16, height: 16 })}
              {!mini && (pending ? "Signing out…" : "Sign out")}
            </button>
            <button onClick={toggleCollapse} className="hidden h-9 w-9 shrink-0 place-items-center rounded-btn border border-line text-muted hover:text-fg lg:grid" title={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
              {Icon("collapse")({ width: 16, height: 16, className: collapsed ? "rotate-180" : undefined })}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
