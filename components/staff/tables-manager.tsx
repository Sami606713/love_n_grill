"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { closeVisit, createTable, deleteTable, newTableQr, saveWifi, setTableActive, updateTable } from "@/app/actions/admin";
import { formatPKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";

type Row = {
  id: number;
  number: number;
  area: string;
  seats: number;
  pin: string;
  isActive: boolean;
  url: string;
  visit: { openedAt: string; guests: number; total: number } | null;
};

const input = "h-10 w-full rounded-btn border border-line bg-bg px-3 text-sm text-fg focus:border-accent focus:outline-none";
const btn = "inline-flex h-9 items-center rounded-btn border border-line px-3 text-xs font-semibold text-fg/90 transition-colors hover:border-fg/40 disabled:opacity-40";
const card = "rounded-card border border-line bg-surface shadow-card";

export function TablesManager({ tables, wifi, base }: { tables: Row[]; wifi: { ssid: string; password: string; security: string }; base: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  // Two-step confirm for "New QR" (it invalidates the printed stand).
  const [confirmQr, setConfirmQr] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const nextNumber = (tables.at(-1)?.number ?? 0) + 1;

  const run = (fn: () => Promise<{ error?: string } | void>) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (res && res.error) setError(res.error);
    });

  const occupied = tables.filter((t) => t.visit);
  const stats = [
    { label: "Tables", value: String(tables.filter((t) => t.isActive).length), hint: `${tables.length} in total` },
    { label: "Occupied now", value: String(occupied.length), hint: occupied.length ? occupied.map((t) => `T${t.number}`).join(", ") : "All free" },
    { label: "Guests seated", value: String(occupied.reduce((n, t) => n + (t.visit?.guests ?? 0), 0)), hint: "Phones joined via QR" },
    { label: "Open bills", value: formatPKR(occupied.reduce((n, t) => n + (t.visit?.total ?? 0), 0)), hint: "Not yet closed" },
  ];

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={cn(card, "p-5")}>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">{s.label}</p>
            <p className="mt-2 text-3xl font-bold tracking-tight">{s.value}</p>
            <p className="mt-1 truncate text-xs text-muted">{s.hint}</p>
          </div>
        ))}
      </div>

      {base.includes("localhost") && (
        <p className="rounded-card border border-accent-2/30 bg-accent-2/10 p-4 text-sm text-accent-2">
          QR codes point to <b>{base}</b>, which phones can&apos;t open. Set <code className="rounded bg-black/30 px-1">SITE_URL</code> in{" "}
          <code className="rounded bg-black/30 px-1">.env.local</code> to your computer&apos;s network address (e.g. http://192.168.1.20:3000) to test with a phone, or
          https://lovengrill.pk when live.
        </p>
      )}
      {error && <p className="rounded-card border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{error}</p>}

      {/* Tables */}
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line p-5">
          <div>
            <h2 className="text-lg">Tables</h2>
            <p className="text-sm text-muted">Each table has its own QR. Guests scan, order and get Wi-Fi. Make a new QR if a stand is lost or copied, then reprint it.</p>
          </div>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const form = e.currentTarget;
              run(async () => {
                const r = await createTable({ number: Number(f.get("number")), area: String(f.get("area") ?? ""), seats: Number(f.get("seats")) });
                if (!r.error) form.reset();
                return r;
              });
            }}
          >
            <label className="grid gap-1 text-xs text-muted">
              No.
              <input name="number" type="number" min={1} defaultValue={nextNumber} key={nextNumber} className={cn(input, "w-20")} required />
            </label>
            <label className="grid gap-1 text-xs text-muted">
              Area
              <input name="area" placeholder="Hall, Family…" className={cn(input, "w-40")} />
            </label>
            <label className="grid gap-1 text-xs text-muted">
              Seats
              <input name="seats" type="number" min={1} defaultValue={4} className={cn(input, "w-20")} required />
            </label>
            <button disabled={pending} className="h-10 rounded-btn bg-fg px-4 text-sm font-semibold text-bg hover:bg-fg/90 disabled:opacity-40">
              + Add table
            </button>
          </form>
        </div>

        {tables.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-lg font-semibold">No tables yet</p>
            <p className="mt-1 text-sm text-muted">Add your first table above, then print its stand.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {tables.map((t) =>
              editing === t.id ? (
                <li key={t.id} className="bg-raised/50 p-5">
                  <form
                    className="flex flex-wrap items-end gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      run(async () => {
                        const r = await updateTable(t.id, { number: Number(f.get("number")), area: String(f.get("area") ?? ""), seats: Number(f.get("seats")) });
                        if (!r.error) setEditing(null);
                        return r;
                      });
                    }}
                  >
                    <label className="grid gap-1 text-xs text-muted">No.<input name="number" type="number" defaultValue={t.number} className={cn(input, "w-20")} /></label>
                    <label className="grid gap-1 text-xs text-muted">Area<input name="area" defaultValue={t.area} className={cn(input, "w-48")} /></label>
                    <label className="grid gap-1 text-xs text-muted">Seats<input name="seats" type="number" defaultValue={t.seats} className={cn(input, "w-20")} /></label>
                    <button className="h-10 rounded-btn bg-accent px-4 text-sm font-semibold text-on-accent">Save</button>
                    <button type="button" className="h-10 rounded-btn border border-line px-4 text-sm" onClick={() => setEditing(null)}>Cancel</button>
                  </form>
                </li>
              ) : (
                <li key={t.id} className={cn("flex flex-wrap items-center gap-x-6 gap-y-3 p-5", !t.isActive && "opacity-50")}>
                  <div className="flex w-44 items-center gap-4">
                    <span className={cn("grid size-12 shrink-0 place-items-center rounded-btn text-lg font-bold", t.visit ? "bg-ok/15 text-ok" : "bg-fg/5")}>
                      {String(t.number).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{t.area || "Table"}</p>
                      <p className="text-xs text-muted">{t.seats} seats</p>
                    </div>
                  </div>
                  <div className="min-w-40 flex-1">
                    {!t.isActive ? (
                      <span className="rounded-full bg-fg/5 px-2.5 py-1 text-xs text-muted">Disabled</span>
                    ) : t.visit ? (
                      <span className="inline-flex items-center gap-2 rounded-full bg-ok/10 px-3 py-1 text-xs font-semibold text-ok">
                        <span className="size-1.5 rounded-full bg-ok" />
                        {t.visit.guests} guest{t.visit.guests === 1 ? "" : "s"}
                        {t.visit.total > 0 && <span className="font-normal text-ok/80">· {formatPKR(t.visit.total)}</span>}
                      </span>
                    ) : (
                      <span className="rounded-full bg-fg/5 px-3 py-1 text-xs text-muted">Free</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {t.visit && (
                      <button disabled={pending} className={cn(btn, "border-ok/40 text-ok hover:border-ok")} onClick={() => run(() => closeVisit(t.id))}>
                        Table free
                      </button>
                    )}
                    <Link href={`/admin/tables/print?ids=${t.id}`} target="_blank" className={btn}>Print</Link>
                    <a href={t.url} target="_blank" rel="noreferrer" className={btn}>Preview</a>
                    {confirmQr === t.id ? (
                      <button
                        disabled={pending}
                        className={cn(btn, "border-danger/60 text-danger")}
                        onClick={() => {
                          setConfirmQr(null);
                          run(() => newTableQr(t.id));
                        }}
                      >
                        Sure? Old QR stops
                      </button>
                    ) : (
                      <button disabled={pending} className={btn} onClick={() => setConfirmQr(t.id)}>New QR</button>
                    )}
                    <button className={btn} onClick={() => setEditing(t.id)}>Edit</button>
                    <button disabled={pending} className={btn} onClick={() => run(() => setTableActive(t.id, !t.isActive))}>
                      {t.isActive ? "Disable" : "Enable"}
                    </button>
                    {confirmDelete === t.id ? (
                      <button
                        disabled={pending}
                        className={cn(btn, "border-danger bg-danger text-white")}
                        onClick={() => {
                          setConfirmDelete(null);
                          run(() => deleteTable(t.id));
                        }}
                      >
                        Delete table {t.number}?
                      </button>
                    ) : (
                      <button disabled={pending} className={cn(btn, "text-danger hover:border-danger/60")} onClick={() => setConfirmDelete(t.id)}>
                        Delete
                      </button>
                    )}
                  </div>
                </li>
              ),
            )}
          </ul>
        )}
      </section>

      <WifiForm wifi={wifi} />
    </div>
  );
}

function WifiForm({ wifi }: { wifi: { ssid: string; password: string; security: string } }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [security, setSecurity] = useState(wifi.security);
  const [show, setShow] = useState(false);

  return (
    <form
      className={cn(card, "p-5")}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => {
          const r = await saveWifi({ ssid: String(f.get("ssid") ?? ""), password: String(f.get("password") ?? ""), security: security as "WPA" });
          setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: "Saved. Phones see the new Wi-Fi straight away." });
        });
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg">Guest Wi-Fi</h2>
          <p className="text-sm text-muted">Shown after a customer scans a table QR. Keep it separate from the staff network.</p>
        </div>
        {wifi.ssid && (
          <span className="inline-flex items-center gap-2 rounded-full bg-ok/10 px-3 py-1 text-xs font-semibold text-ok">
            <span className="size-1.5 rounded-full bg-ok" /> {wifi.ssid}
          </span>
        )}
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-[1.2fr_0.8fr_1.2fr_auto] md:items-end">
        <label className="grid gap-1 text-xs text-muted">
          Network name
          <input name="ssid" defaultValue={wifi.ssid} placeholder="LoveNGrill-Guest" className={input} />
        </label>
        <label className="grid gap-1 text-xs text-muted">
          Security
          <select value={security} onChange={(e) => setSecurity(e.target.value)} className={input}>
            <option value="WPA">WPA / WPA2</option>
            <option value="WEP">WEP</option>
            <option value="nopass">Open (no password)</option>
          </select>
        </label>
        {security !== "nopass" ? (
          <label className="grid gap-1 text-xs text-muted">
            Password
            <span className="relative">
              <input name="password" type={show ? "text" : "password"} defaultValue={wifi.password} className={cn(input, "pr-14")} autoComplete="off" />
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted hover:text-fg" onClick={() => setShow((s) => !s)}>
                {show ? "Hide" : "Show"}
              </button>
            </span>
          </label>
        ) : (
          <span />
        )}
        <button disabled={pending} className="h-10 rounded-btn bg-accent px-5 text-sm font-semibold text-on-accent hover:brightness-110 disabled:opacity-40">
          {pending ? "Saving…" : "Save Wi-Fi"}
        </button>
      </div>
      {msg && <p className={cn("mt-3 text-sm", msg.ok ? "text-ok" : "text-danger")}>{msg.text}</p>}
    </form>
  );
}
