"use client";

import { useState, useTransition } from "react";
import { signIn } from "@/app/actions/staff";

const input =
  "mt-2 h-12 w-full rounded-btn border border-line bg-surface px-4 text-[15px] placeholder:text-muted/60 transition-colors focus:border-accent focus:bg-raised focus:outline-none";

export function SignInForm({ next }: { next?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [pending, start] = useTransition();

  return (
    <form
      className="relative w-full max-w-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const r = await signIn(String(f.get("email") ?? ""), String(f.get("password") ?? ""), next);
          if ("error" in r) setError(r.error);
          // Full page load into the right screens for this role.
          else window.location.assign(r.to);
        });
      }}
    >
      <div className="mb-10 flex items-center gap-3 lg:hidden">
        <span className="grid size-10 place-items-center rounded-btn bg-accent font-bold text-on-accent">L</span>
        <span className="font-bold">Love n&apos; Grill</span>
      </div>

      <h1 className="text-3xl">Welcome back</h1>
      <p className="mt-2 text-muted">Sign in with your work email. You&apos;ll see the screens for your role.</p>

      <label className="mt-8 block text-sm font-medium">
        Email
        <input name="email" type="email" autoComplete="username" required autoFocus className={input} placeholder="you@lovengrill.pk" />
      </label>
      <label className="mt-5 block text-sm font-medium">
        Password
        <span className="relative block">
          <input name="password" type={show ? "text" : "password"} autoComplete="current-password" required className={`${input} pr-16`} placeholder="••••••••" />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-2 top-[calc(50%+4px)] -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-muted hover:text-fg"
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? "Hide" : "Show"}
          </button>
        </span>
      </label>

      {error && (
        <p role="alert" className="mt-5 flex items-start gap-2 rounded-btn border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
          <span aria-hidden>⚠</span>
          {error}
        </p>
      )}

      <button
        disabled={pending}
        className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-accent font-semibold text-on-accent transition-all hover:brightness-110 disabled:opacity-60"
      >
        {pending && <span className="size-4 animate-spin rounded-full border-2 border-on-accent/30 border-t-on-accent" />}
        {pending ? "Signing in…" : "Sign in"}
      </button>

      <p className="mt-8 border-t border-line pt-6 text-center text-sm text-muted">
        Forgot your password? Ask an admin to reset it from <span className="text-fg">Staff &amp; roles</span>.
      </p>
    </form>
  );
}
