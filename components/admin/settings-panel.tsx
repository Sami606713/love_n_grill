"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteZone, saveHours, saveInfo, saveZone, setOnlineOrdering, setZoneActive, type InfoInput } from "@/app/actions/settings";
import { DAYS, DEFAULT_HOURS, onlineOrdering, openState, summarizeHours, type OrderingSettings, type WeekHours } from "@/lib/hours";
import { formatPKR } from "@/lib/pricing";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const card = "rounded-card border border-line bg-surface p-5 shadow-card";
const input = "h-10 w-full rounded-btn border border-line bg-bg px-3 text-sm text-fg placeholder:text-muted/60 focus:border-accent focus:outline-none disabled:opacity-40";
const label = "grid gap-1.5 text-xs text-muted";
const primary = "h-10 rounded-btn bg-accent px-5 text-sm font-semibold text-on-accent hover:brightness-110 disabled:opacity-40";
const ghost = "h-9 rounded-btn border border-line px-3 text-sm font-medium hover:border-fg/30 disabled:opacity-40";

type Zone = { id: number; name: string; fee: number; minOrder: number; isActive: boolean; orders: number };

/** Run a server action with a toast for the result. */
function useSave() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ error?: string }>, ok: string) =>
    start(async () => {
      const r = await fn();
      if (r.error) toast.error(r.error);
      else toast.success(ok);
    });
  return [pending, run] as const;
}

function Switch({ on, onClick, disabled, label: text }: { on: boolean; onClick: () => void; disabled?: boolean; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={text} disabled={disabled} onClick={onClick} className="flex items-center gap-2 text-sm disabled:opacity-40">
      <span className={cn("relative inline-block h-5 w-9 shrink-0 rounded-full transition-colors", on ? "bg-ok" : "bg-fg/15")}>
        <span className={cn("absolute top-0.5 size-4 rounded-full bg-white transition-[left]", on ? "left-[18px]" : "left-0.5")} />
      </span>
    </button>
  );
}

export function SettingsPanel({ ordering, info, zones }: { ordering: OrderingSettings; info: InfoInput; zones: Zone[] }) {
  return (
    <div className="grid gap-6">
      <OrderingCard s={ordering} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <HoursCard initial={ordering.openingHours} />
        <ZonesCard zones={zones} />
      </div>
      <InfoCard info={info} />
    </div>
  );
}

/* ───────────── Online ordering ───────────── */

function OrderingCard({ s }: { s: OrderingSettings }) {
  const now = useNow();
  const [pending, run] = useSave();
  const state = now ? onlineOrdering(s, now) : null;
  const paused = !s.acceptingOrders || (!!s.pausedUntil && now != null && new Date(s.pausedUntil) > now);
  const hoursNote = s.openingHours && now ? openState(s.openingHours, now).label : "No opening hours set, open any time";

  return (
    <section className={cn(card, "flex flex-wrap items-center gap-x-8 gap-y-4")}>
      <div className="min-w-60 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Website orders</p>
        <div className="mt-2 flex items-center gap-3">
          <span className={cn("size-3 rounded-full", !state ? "bg-fg/20" : state.open ? "bg-ok shadow-[0_0_0_4px] shadow-ok/20" : "bg-danger shadow-[0_0_0_4px] shadow-danger/20")} />
          <h2 className="text-2xl">{!state ? "…" : state.open ? "Taking orders" : paused ? "Paused" : "Closed"}</h2>
        </div>
        <p className="mt-1 text-sm text-muted">{state && !state.open ? state.reason : hoursNote}</p>
        <p className="mt-1 text-xs text-muted">Table QR ordering always works: those guests are already inside.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {paused ? (
          <button className={primary} disabled={pending} onClick={() => run(() => setOnlineOrdering("on"), "Online orders are back on")}>
            Resume orders now
          </button>
        ) : (
          <>
            <span className="mr-1 text-sm text-muted">Busy? Pause for</span>
            {([30, 60, 120] as const).map((m) => (
              <button key={m} className={ghost} disabled={pending} onClick={() => run(() => setOnlineOrdering(m), `Paused for ${m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? "s" : ""}`}`)}>
                {m < 60 ? `${m} min` : `${m / 60} hr`}
              </button>
            ))}
            <button className={cn(ghost, "border-danger/40 text-danger hover:border-danger")} disabled={pending} onClick={() => run(() => setOnlineOrdering("off"), "Online orders paused until you resume")}>
              Until I resume
            </button>
          </>
        )}
      </div>
    </section>
  );
}

/* ───────────── Opening hours ───────────── */

function HoursCard({ initial }: { initial: WeekHours | null }) {
  const [auto, setAuto] = useState(initial !== null);
  const [week, setWeek] = useState<WeekHours>(initial ?? DEFAULT_HOURS);
  const [pending, run] = useSave();
  const set = (i: number, patch: Partial<WeekHours[number]>) => setWeek((w) => w.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  return (
    <section className={card}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg">Opening hours</h2>
          <p className="text-sm text-muted">The website stops taking orders outside these times. Pakistan time.</p>
        </div>
        <Switch on={auto} onClick={() => setAuto((a) => !a)} label="Open and close automatically" />
      </div>

      <div className={cn("mt-4 grid gap-1.5", !auto && "pointer-events-none opacity-40")}>
        {week.map((d, i) => (
          <div key={DAYS[i]} className="grid grid-cols-[6.5rem_auto_1fr] items-center gap-3 rounded-btn px-2 py-1.5 even:bg-bg/40">
            <span className="text-sm font-medium">{DAYS[i]}</span>
            <Switch on={!d.closed} onClick={() => set(i, { closed: !d.closed })} label={`${DAYS[i]} open`} />
            {d.closed ? (
              <span className="text-sm text-muted">Closed</span>
            ) : (
              <span className="flex items-center gap-2">
                <input type="time" value={d.open} onChange={(e) => set(i, { open: e.target.value })} className={cn(input, "h-9 w-[7.5rem]")} aria-label={`${DAYS[i]} opens`} />
                <span className="text-muted">to</span>
                <input type="time" value={d.close} onChange={(e) => set(i, { close: e.target.value })} className={cn(input, "h-9 w-[7.5rem]")} aria-label={`${DAYS[i]} closes`} />
              </span>
            )}
          </div>
        ))}
      </div>
      {auto && <p className="mt-3 text-xs text-muted">Closing earlier than opening (e.g. 10 am to 1 am) means after midnight.</p>}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <button type="button" className={ghost} disabled={!auto} onClick={() => setWeek((w) => w.map(() => ({ ...w[0] })))}>
          Copy Monday to all days
        </button>
        <button
          className={primary}
          disabled={pending}
          onClick={() => run(() => saveHours(auto ? week : null), auto ? `Saved · ${summarizeHours(week)}` : "Automatic hours switched off")}
        >
          {pending ? "Saving…" : "Save hours"}
        </button>
      </div>
    </section>
  );
}

/* ───────────── Delivery areas ───────────── */

function ZonesCard({ zones }: { zones: Zone[] }) {
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [pending, run] = useSave();

  return (
    <section className={card}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg">Delivery areas</h2>
          <p className="text-sm text-muted">Customers pick one at checkout. The fee is added to their bill.</p>
        </div>
        <button className={ghost} onClick={() => setEditing("new")} disabled={editing === "new"}>
          + Add area
        </button>
      </div>

      <ul className="mt-4 divide-y divide-line">
        {editing === "new" && <ZoneForm onDone={() => setEditing(null)} />}
        {zones.map((z) =>
          editing === z.id ? (
            <ZoneForm key={z.id} zone={z} onDone={() => setEditing(null)} />
          ) : (
            <li key={z.id} className={cn("flex items-center gap-3 py-3", !z.isActive && "opacity-50")}>
              <Switch on={z.isActive} disabled={pending} onClick={() => run(() => setZoneActive(z.id, !z.isActive), z.isActive ? `${z.name} switched off` : `${z.name} switched on`)} label={`Deliver to ${z.name}`} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{z.name}</p>
                <p className="text-xs text-muted">
                  Fee {z.fee ? formatPKR(z.fee) : "free"} · Min order {z.minOrder ? formatPKR(z.minOrder) : "none"} · {z.orders} orders
                </p>
              </div>
              <button className="text-sm font-medium text-muted hover:text-fg" onClick={() => setEditing(z.id)}>
                Edit
              </button>
              {z.orders === 0 && (
                <button className="text-sm font-medium text-danger/80 hover:text-danger" disabled={pending} onClick={() => run(() => deleteZone(z.id), `${z.name} removed`)}>
                  Remove
                </button>
              )}
            </li>
          ),
        )}
        {!zones.length && editing !== "new" && <li className="py-6 text-center text-sm text-muted">No delivery areas yet. Add one so customers can order delivery.</li>}
      </ul>
    </section>
  );
}

function ZoneForm({ zone, onDone }: { zone?: Zone; onDone: () => void }) {
  const [pending, start] = useTransition();
  return (
    <li className="py-3">
      <form
        className="grid gap-3 sm:grid-cols-[1fr_6.5rem_6.5rem] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          start(async () => {
            const r = await saveZone({ id: zone?.id, name: String(f.get("name")), fee: Number(f.get("fee")), minOrder: Number(f.get("minOrder")) });
            if (r.error) return void toast.error(r.error);
            toast.success(zone ? "Area updated" : "Area added");
            onDone();
          });
        }}
      >
        <label className={label}>
          Area
          <input name="name" defaultValue={zone?.name} placeholder="e.g. Haripur city" className={input} autoFocus required />
        </label>
        <label className={label}>
          Fee (Rs)
          <input name="fee" type="number" min={0} step={10} defaultValue={zone?.fee ?? 0} className={input} />
        </label>
        <label className={label}>
          Min order (Rs)
          <input name="minOrder" type="number" min={0} step={50} defaultValue={zone?.minOrder ?? 0} className={input} />
        </label>
        <div className="flex justify-end gap-2 sm:col-span-3">
          <button type="button" className={ghost} onClick={onDone}>
            Cancel
          </button>
          <button className={cn(primary, "h-9")} disabled={pending}>
            {pending ? "Saving…" : zone ? "Save area" : "Add area"}
          </button>
        </div>
      </form>
    </li>
  );
}

/* ───────────── Restaurant details & tax ───────────── */

const FIELDS: { name: keyof InfoInput; label: string; hint?: string; wide?: boolean; type?: string }[] = [
  { name: "name", label: "Restaurant name" },
  { name: "phone", label: "Phone", hint: "+92 319 9921117" },
  { name: "tagline", label: "Tagline", wide: true },
  { name: "address", label: "Address", wide: true },
  { name: "whatsapp", label: "WhatsApp number", hint: "923199921117" },
  { name: "email", label: "Email", type: "email" },
  { name: "instagram", label: "Instagram link", hint: "https://instagram.com/…" },
  { name: "tiktok", label: "TikTok link", hint: "https://www.tiktok.com/@…" },
  { name: "latitude", label: "Map latitude", hint: "33.9943992" },
  { name: "longitude", label: "Map longitude", hint: "72.9378945" },
];

function InfoCard({ info }: { info: InfoInput }) {
  const [pending, run] = useSave();
  return (
    <form
      className={card}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const data = Object.fromEntries(FIELDS.map((x) => [x.name, String(f.get(x.name) ?? "")])) as Omit<InfoInput, "taxPercent">;
        run(() => saveInfo({ ...data, taxPercent: Number(f.get("taxPercent")) }), "Details saved. The website shows them now.");
      }}
    >
      <h2 className="text-lg">Restaurant details & tax</h2>
      <p className="text-sm text-muted">Shown in the website footer, contact page and on receipts.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {FIELDS.map((x) => (
          <label key={x.name} className={cn(label, x.wide && "md:col-span-2")}>
            {x.label}
            <input name={x.name} type={x.type ?? "text"} defaultValue={String(info[x.name] ?? "")} placeholder={x.hint} className={input} />
          </label>
        ))}
        <label className={label}>
          Tax on orders (%)
          <input name="taxPercent" type="number" min={0} max={30} step={1} defaultValue={info.taxPercent} className={cn(input, "w-28")} />
          <span>Added on top of menu prices at checkout. 0 = no tax line.</span>
        </label>
      </div>
      <div className="mt-5 flex justify-end border-t border-line pt-4">
        <button className={primary} disabled={pending}>
          {pending ? "Saving…" : "Save details"}
        </button>
      </div>
    </form>
  );
}
