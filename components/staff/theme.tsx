"use client";

import { useEffect, useSyncExternalStore } from "react";
import { STAFF_THEME_KEY } from "@/lib/staff-theme";
import { cn } from "@/lib/utils";

/**
 * Staff screens' Light / Dark / System theme. The choice is kept per device
 * (localStorage) and resolved into <html data-staff-theme="light|dark">,
 * which globals.css reads.
 */
export type ThemeChoice = "light" | "dark" | "system";
const KEY = STAFF_THEME_KEY;
const EVENT = "lng-staff-theme";

const read = (): ThemeChoice => {
  const v = localStorage.getItem(KEY);
  return v === "light" || v === "dark" ? v : "system";
};

function apply() {
  const choice = read();
  const dark = choice === "dark" || (choice === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.staffTheme = dark ? "dark" : "light";
}

function subscribe(cb: () => void) {
  const mq = matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  mq.addEventListener("change", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
    mq.removeEventListener("change", cb);
  };
}

/** Keeps the page in step after in-app navigation, other tabs, and device light/dark changes. */
export function ThemeSync() {
  useEffect(() => {
    apply();
    return subscribe(apply);
  }, []);
  return null;
}

const OPTIONS: { value: ThemeChoice; label: string; icon: React.ReactNode }[] = [
  {
    value: "light",
    label: "Light",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    ),
  },
  {
    value: "system",
    label: "System",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M8 20h8M12 16v4" />
      </svg>
    ),
  },
  {
    value: "dark",
    label: "Dark",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
      </svg>
    ),
  },
];

export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const choice = useSyncExternalStore(subscribe, read, () => "system" as ThemeChoice);
  const set = (v: ThemeChoice) => {
    localStorage.setItem(KEY, v);
    window.dispatchEvent(new Event(EVENT));
  };
  return (
    <div role="radiogroup" aria-label="Theme" className={cn("grid grid-cols-3 gap-0.5 rounded-btn border border-line bg-bg p-0.5", compact && "grid-cols-1")}>
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={choice === o.value}
          title={o.label}
          onClick={() => set(o.value)}
          className={cn(
            "flex h-8 items-center justify-center gap-1.5 rounded-[7px] text-xs font-medium transition-colors",
            choice === o.value ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg",
          )}
        >
          {o.icon}
          {!compact && o.label}
        </button>
      ))}
    </div>
  );
}
