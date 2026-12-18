"use client";

import { useSyncExternalStore, useState } from "react";
import type { Joined, View } from "@/components/table/table-app";
import { cn } from "@/lib/utils";

type Platform = "ios" | "android" | "other";
const noop = () => () => {};
function detect(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "other";
}

export function TableWifi({ state, code, go }: { state: Joined; code: string; go: (v: View) => void }) {
  const platform = useSyncExternalStore<Platform>(noop, detect, () => "other");
  const [copied, setCopied] = useState(false);
  const wifi = state.wifi;

  const copy = async () => {
    if (!wifi?.password) return;
    try {
      await navigator.clipboard.writeText(wifi.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  if (!wifi) {
    return (
      <div className="px-5 pt-10">
        <h1 className="text-6xl">Wi-Fi</h1>
        <p className="mt-4 text-muted">Guest Wi-Fi isn&apos;t set up yet. Please ask a waiter.</p>
        <button onClick={() => go("menu")} className="mt-8 h-14 w-full rounded-btn bg-accent font-bold uppercase tracking-widest text-on-accent">
          Order food →
        </button>
      </div>
    );
  }

  const open = wifi.security === "nopass";
  const step = "flex items-start gap-3 text-sm text-muted";

  return (
    <div className="px-5 pt-10">
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent">Free guest Wi-Fi</p>
      <h1 className="mt-3 text-6xl">Get online</h1>

      <div className="mt-8 rounded-card border border-line bg-surface p-5">
        <p className="text-xs font-bold uppercase tracking-widest text-muted">Network</p>
        <p className="mt-1 font-display text-3xl">{wifi.ssid}</p>
        {!open && (
          <>
            <p className="mt-4 text-xs font-bold uppercase tracking-widest text-muted">Password</p>
            <div className="mt-1 flex items-center gap-3">
              <code className="flex-1 select-all rounded-md bg-bg px-3 py-3 font-mono text-lg">{wifi.password}</code>
              <button onClick={copy} className={cn("h-12 rounded-md px-4 font-bold", copied ? "bg-ok text-on-accent" : "bg-fg text-bg")}>
                {copied ? "Copied ✓" : "Copy"}
              </button>
            </div>
          </>
        )}
      </div>

      {platform === "ios" && (
        <div className="mt-6">
          <a href={`/t/${code}/wifi-profile`} className="flex h-16 items-center justify-center rounded-btn bg-accent text-lg font-bold uppercase tracking-widest text-on-accent">
            Join on iPhone
          </a>
          <ol className="mt-4 space-y-2">
            <li className={step}><b className="text-fg">1.</b> Tap the button and choose <b className="text-fg">Allow</b>.</li>
            <li className={step}><b className="text-fg">2.</b> Open <b className="text-fg">Settings → Profile Downloaded → Install</b>.</li>
            <li className={step}><b className="text-fg">3.</b> You&apos;re connected, and next time it joins by itself.</li>
          </ol>
        </div>
      )}

      {platform === "android" && (
        <div className="mt-6">
          <a
            href="intent:#Intent;action=android.settings.WIFI_SETTINGS;end"
            onClick={() => void copy()}
            className="flex h-16 items-center justify-center rounded-btn bg-accent text-lg font-bold uppercase tracking-widest text-on-accent"
          >
            Open Wi-Fi settings
          </a>
          <ol className="mt-4 space-y-2">
            <li className={step}><b className="text-fg">1.</b> The password is copied for you.</li>
            <li className={step}><b className="text-fg">2.</b> Tap <b className="text-fg">{wifi.ssid}</b>, long-press the password box and <b className="text-fg">Paste</b>.</li>
          </ol>
        </div>
      )}

      {platform === "other" && (
        <p className="mt-6 text-sm text-muted">Open your Wi-Fi settings, choose <b className="text-fg">{wifi.ssid}</b>{open ? "" : " and enter the password above"}.</p>
      )}

      <button onClick={() => go("menu")} className="mt-10 h-14 w-full rounded-btn border border-line font-bold uppercase tracking-widest">
        Order food →
      </button>
    </div>
  );
}
