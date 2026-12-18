"use client";

import { useState, useTransition } from "react";
import { changeStaffRole, createStaff, resetStaffPassword, setStaffActive } from "@/app/actions/staff";
import { ROLE_INFO, type Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type Person = { id: number; name: string; email: string; role: Role; isActive: boolean; lastLoginAt: string | null };

const input = "h-10 w-full rounded-btn border border-line bg-bg px-3 text-sm text-fg focus:border-accent focus:outline-none";
const btn = "inline-flex h-9 items-center rounded-btn border border-line px-3 text-xs font-semibold transition-colors hover:border-fg/40 disabled:opacity-40";
const card = "rounded-card border border-line bg-surface shadow-card";
const ROLES: Role[] = ["admin", "manager", "chef", "waiter"];
const ROLE_TONE: Record<Role, string> = {
  admin: "bg-accent/15 text-accent",
  manager: "bg-accent-2/15 text-accent-2",
  chef: "bg-ok/15 text-ok",
  waiter: "bg-[#8fc4ee]/15 text-[#8fc4ee]",
};
const ROLE_ICON: Record<Role, string> = { admin: "★", manager: "◆", chef: "🔥", waiter: "🍽" };

const initials = (name: string) => name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

export function StaffManager({ people, meId, canManageAdmins }: { people: Person[]; meId: number; canManageAdmins: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [role, setRole] = useState<Role>("chef");
  const [resetFor, setResetFor] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const assignable = ROLES.filter((r) => r !== "admin" || canManageAdmins);
  const counts = Object.fromEntries(ROLES.map((r) => [r, people.filter((p) => p.role === r && p.isActive).length])) as Record<Role, number>;

  const run = (fn: () => Promise<{ error?: string }>, okText?: string) =>
    start(async () => {
      const r = await fn();
      setMsg(r.error ? { ok: false, text: r.error } : okText ? { ok: true, text: okText } : null);
    });

  return (
    <div className="space-y-6">
      {/* Roles overview */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ROLES.map((r) => (
          <div key={r} className={cn(card, "p-5")}>
            <div className="flex items-center justify-between">
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", ROLE_TONE[r])}>
                {ROLE_ICON[r]} {ROLE_INFO[r].label}
              </span>
              <span className="text-2xl font-bold">{counts[r]}</span>
            </div>
            <p className="mt-3 text-sm text-muted">{ROLE_INFO[r].description}</p>
          </div>
        ))}
      </div>

      {msg && <p className={cn("rounded-card border p-3 text-sm", msg.ok ? "border-ok/30 bg-ok/10 text-ok" : "border-danger/30 bg-danger/10 text-danger")}>{msg.text}</p>}

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
          <div>
            <h2 className="text-lg">Team</h2>
            <p className="text-sm text-muted">{people.filter((p) => p.isActive).length} active · everyone signs in at /login with their email</p>
          </div>
          <button onClick={() => setAdding((a) => !a)} className="h-10 rounded-btn bg-accent px-4 text-sm font-semibold text-on-accent hover:brightness-110">
            {adding ? "Close" : "+ Add member"}
          </button>
        </div>

        {adding && (
          <form
            className="border-b border-line bg-raised/40 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const f = new FormData(form);
              run(async () => {
                const r = await createStaff({ name: String(f.get("name")), email: String(f.get("email")), role, password: String(f.get("password")) });
                if (!r.error) {
                  form.reset();
                  setAdding(false);
                }
                return r;
              }, "Account created. Share the email and temporary password with them privately.");
            }}
          >
            <div className="grid gap-3 md:grid-cols-[1fr_1.2fr_0.8fr_1fr_auto] md:items-end">
              <label className="grid gap-1 text-xs text-muted">Full name<input name="name" required minLength={2} className={input} /></label>
              <label className="grid gap-1 text-xs text-muted">Email<input name="email" type="email" required autoComplete="off" className={input} /></label>
              <label className="grid gap-1 text-xs text-muted">
                Role
                <select value={role} onChange={(e) => setRole(e.target.value as Role)} className={input}>
                  {assignable.map((r) => <option key={r} value={r}>{ROLE_INFO[r].label}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-xs text-muted">
                Temporary password
                <input name="password" type="text" required minLength={8} autoComplete="new-password" placeholder="Min 8 characters" className={input} />
              </label>
              <button disabled={pending} className="h-10 rounded-btn bg-fg px-5 text-sm font-semibold text-bg disabled:opacity-40">Create</button>
            </div>
            <p className="mt-2 text-xs text-muted">{ROLE_INFO[role].label}: {ROLE_INFO[role].description}</p>
          </form>
        )}

        <ul className="divide-y divide-line">
          {people.map((p) => {
            const editable = p.id !== meId && (p.role !== "admin" || canManageAdmins);
            return (
              <li key={p.id} className={cn("p-5", !p.isActive && "opacity-55")}>
                <div className="flex flex-wrap items-center gap-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-fg/8 text-sm font-bold">{initials(p.name)}</span>
                  <div className="min-w-48 flex-1">
                    <p className="font-semibold">
                      {p.name} {p.id === meId && <span className="ml-1 text-xs font-normal text-muted">(you)</span>}
                      {!p.isActive && <span className="ml-2 rounded-full bg-danger/15 px-2 py-0.5 text-[11px] text-danger">Deactivated</span>}
                    </p>
                    <p className="truncate text-sm text-muted">
                      {p.email} · {p.lastLoginAt ? `last signed in ${new Date(p.lastLoginAt).toLocaleDateString("en-PK", { day: "numeric", month: "short" })}` : "never signed in"}
                    </p>
                  </div>
                  {editable ? (
                    <select
                      value={p.role}
                      disabled={pending}
                      onChange={(e) => run(() => changeStaffRole(p.id, e.target.value as Role), "Role updated.")}
                      className="h-9 rounded-btn border border-line bg-bg px-3 text-xs font-semibold"
                      aria-label={`Role for ${p.name}`}
                    >
                      {assignable.map((r) => <option key={r} value={r}>{ROLE_INFO[r].label}</option>)}
                    </select>
                  ) : (
                    <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", ROLE_TONE[p.role])}>{ROLE_INFO[p.role].label}</span>
                  )}
                  {editable && (
                    <div className="flex gap-1.5">
                      <button disabled={pending} className={btn} onClick={() => setResetFor(resetFor === p.id ? null : p.id)}>Reset password</button>
                      <button disabled={pending} className={cn(btn, p.isActive && "hover:border-danger/60 hover:text-danger")} onClick={() => run(() => setStaffActive(p.id, !p.isActive))}>
                        {p.isActive ? "Deactivate" : "Reactivate"}
                      </button>
                    </div>
                  )}
                </div>
                {resetFor === p.id && (
                  <form
                    className="mt-4 flex flex-wrap gap-2 pl-14"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const pw = String(new FormData(e.currentTarget).get("pw") ?? "");
                      run(async () => {
                        const r = await resetStaffPassword(p.id, pw);
                        if (!r.error) setResetFor(null);
                        return r;
                      }, `New password set for ${p.name}.`);
                    }}
                  >
                    <input name="pw" type="text" minLength={8} required autoComplete="new-password" placeholder="New password (min 8)" className={cn(input, "w-64")} />
                    <button className="h-10 rounded-btn bg-fg px-4 text-sm font-semibold text-bg">Save password</button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
