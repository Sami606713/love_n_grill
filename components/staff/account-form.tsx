"use client";

import { useState, useTransition } from "react";
import { changeMyPassword } from "@/app/actions/staff";
import { cn } from "@/lib/utils";

const input = "mt-2 h-11 w-full rounded-btn border border-line bg-bg px-3 focus:border-accent focus:outline-none";

export function AccountForm() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="h-fit rounded-card border border-line bg-surface p-6 shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const next = String(f.get("next"));
        if (next !== String(f.get("confirm"))) return setMsg({ ok: false, text: "The new passwords don't match." });
        start(async () => {
          const r = await changeMyPassword(String(f.get("current")), next);
          if (r.error) setMsg({ ok: false, text: r.error });
          else {
            form.reset();
            setMsg({ ok: true, text: "Password changed." });
          }
        });
      }}
    >
      <h2 className="text-lg">Change password</h2>
      <p className="mt-1 text-sm text-muted">Use at least 8 characters. You&apos;ll stay signed in on this device.</p>
      <label className="mt-5 block text-sm font-medium">
        Current password
        <input name="current" type="password" required autoComplete="current-password" className={input} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        New password
        <input name="next" type="password" required minLength={8} autoComplete="new-password" className={input} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Repeat new password
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={input} />
      </label>
      {msg && <p className={cn("mt-4 rounded-btn p-3 text-sm", msg.ok ? "bg-ok/10 text-ok" : "bg-danger/10 text-danger")}>{msg.text}</p>}
      <button disabled={pending} className="mt-5 h-11 rounded-btn bg-accent px-5 text-sm font-semibold text-on-accent hover:brightness-110 disabled:opacity-50">
        {pending ? "Saving…" : "Update password"}
      </button>
    </form>
  );
}
