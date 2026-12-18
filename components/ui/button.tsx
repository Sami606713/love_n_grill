import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "outline" | "ghost" | "soft";
type Size = "sm" | "md" | "lg";

const base = cn(
  "inline-flex items-center justify-center gap-2 rounded-btn font-sans font-bold transition-all duration-200 select-none",
  "disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]",
  // Grill buttons shout, Brew buttons talk.
  "in-data-[brand=grill]:uppercase in-data-[brand=grill]:tracking-[0.08em]",
);

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-accent hover:brightness-110 hover:shadow-card",
  outline: "border-2 border-fg/80 text-fg hover:bg-fg hover:text-bg",
  ghost: "text-fg/80 hover:text-fg hover:bg-fg/5",
  soft: "bg-surface text-fg border border-line hover:border-fg/40",
};

const sizes: Record<Size, string> = {
  sm: "h-10 px-4 text-xs",
  md: "h-12 px-6 text-sm",
  lg: "h-14 px-8 text-[0.95rem]",
};

export function buttonStyles({ variant = "primary", size = "md", className }: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({ variant, size, className, ...props }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonStyles({ variant, size, className })} {...props} />;
}

export function LinkButton({ variant, size, className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonStyles({ variant, size, className })} {...props} />;
}
