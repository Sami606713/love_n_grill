"use client";

import { useEffect, useTransition } from "react";
import { requestService } from "@/app/actions/table";
import type { Joined } from "@/components/table/table-app";
import type { ServiceKind } from "@/lib/table-types";
import { cn } from "@/lib/utils";

const OPTIONS: { kind: ServiceKind; icon: string; label: string }[] = [
  { kind: "waiter", icon: "🙋", label: "Call a waiter" },
  { kind: "water", icon: "💧", label: "Water please" },
  { kind: "tissues", icon: "🧻", label: "Tissues" },
  { kind: "bill", icon: "🧾", label: "Bring the bill" },
];

export function HelpSheet({ state, code, onClose, onDone }: { state: Joined; code: string; onClose: () => void; onDone: (msg: string) => void }) {
  const [pending, start] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-end" role="dialog" aria-modal="true" aria-label="Ask for help">
      <button className="absolute inset-0 bg-black/60" onClick={onClose} aria-label="Close" />
      <div className="relative mx-auto w-full max-w-xl animate-rise rounded-t-3xl border-t border-line bg-surface px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-6">
        <div className="mx-auto mb-5 h-1.5 w-12 rounded-full bg-line" />
        <h2 className="text-4xl">Need something?</h2>
        <p className="mt-1 text-sm text-muted">Tap once. The team sees it straight away.</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          {OPTIONS.map((o) => {
            const sent = state.openRequests.includes(o.kind);
            return (
              <button
                key={o.kind}
                disabled={pending || sent}
                onClick={() =>
                  start(async () => {
                    await requestService(code, o.kind);
                    onDone(o.kind === "bill" ? "🧾 Bill requested, a waiter is coming" : "🔔 The team has been told");
                    onClose();
                  })
                }
                className={cn(
                  "flex h-24 flex-col items-center justify-center gap-1 rounded-card border text-sm font-bold transition-colors",
                  sent ? "border-ok bg-ok/10 text-ok" : "border-line bg-bg hover:border-accent",
                )}
              >
                <span className="text-3xl" aria-hidden>{o.icon}</span>
                {sent ? "Requested ✓" : o.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
