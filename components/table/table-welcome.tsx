"use client";

import { useState, useTransition } from "react";
import { setMyName } from "@/app/actions/table";
import type { Joined, View } from "@/components/table/table-app";

export function TableWelcome({ state, code, go, onHelp }: { state: Joined; code: string; go: (v: View) => void; onHelp: () => void }) {
  const [name, setName] = useState(state.me.name.startsWith("Guest ") ? "" : state.me.name);
  const [, start] = useTransition();
  const saveName = () => {
    if (name.trim() && name.trim() !== state.me.name) start(() => setMyName(code, name));
  };

  return (
    <div className="relative overflow-hidden px-5 pt-10">
      <div aria-hidden className="absolute -right-24 -top-10 size-80 animate-flicker rounded-full bg-accent/25 blur-[90px]" />
      <p className="relative text-xs font-bold uppercase tracking-[0.3em] text-accent">Love n&apos; Grill · Love n&apos; Brew</p>
      <h1 className="relative mt-4 text-[22vw] leading-[0.88] sm:text-9xl">
        Table
        <br />
        <span className="text-accent">{String(state.table.number).padStart(2, "0")}</span>
      </h1>
      {state.table.area && <p className="relative mt-3 text-muted">{state.table.area}</p>}

      <div className="relative mt-10 grid gap-3">
        <button onClick={() => go("menu")} className="flex h-20 items-center justify-between rounded-card bg-accent px-6 text-on-accent shadow-card">
          <span className="text-left">
            <span className="block font-display text-3xl uppercase leading-none">Order food</span>
            <span className="text-sm font-semibold opacity-80">Pizza, burgers, coffee, shakes…</span>
          </span>
          <span className="text-3xl" aria-hidden>🍕</span>
        </button>
        <button onClick={() => go("wifi")} className="flex h-20 items-center justify-between rounded-card border border-line bg-surface px-6">
          <span className="text-left">
            <span className="block font-display text-3xl uppercase leading-none">Connect Wi-Fi</span>
            <span className="text-sm text-muted">{state.wifi ? state.wifi.ssid : "Ask a waiter for Wi-Fi"}</span>
          </span>
          <span className="text-3xl" aria-hidden>📶</span>
        </button>
        <button onClick={onHelp} className="flex h-16 items-center justify-between rounded-card border border-line bg-surface px-6">
          <span className="font-semibold">Call a waiter</span>
          <span className="text-2xl" aria-hidden>🔔</span>
        </button>
      </div>

      <label className="relative mt-8 block">
        <span className="text-sm font-semibold text-muted">Your name (so friends see who ordered what)</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 24))}
          onBlur={saveName}
          onKeyDown={(e) => e.key === "Enter" && (e.currentTarget.blur(), saveName())}
          placeholder={state.me.name}
          className="mt-2 h-12 w-full rounded-md border border-line bg-surface px-4 focus:border-accent focus:outline-none"
        />
      </label>

      {state.guests.length > 1 && (
        <p className="relative mt-6 text-sm text-muted">
          At this table: {state.guests.map((g) => (g.isMe ? "you" : g.name)).join(", ")}
        </p>
      )}
    </div>
  );
}
