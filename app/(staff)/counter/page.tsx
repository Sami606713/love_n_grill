import type { Metadata } from "next";
import { Suspense } from "react";
import { getCounter } from "@/app/actions/bill";
import { CounterBoard } from "@/components/staff/counter-board";
import { StaffShell } from "@/components/staff/staff-shell";
import { requirePermission } from "@/lib/auth";

export const metadata: Metadata = { title: "Counter · Love n' Grill", robots: { index: false } };

export default function CounterPage() {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Loading counter…</div>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requirePermission("payments.confirm", "/counter");
  const data = await getCounter();
  return (
    <StaffShell user={user} active="counter" title="Counter" subtitle="Table payments and receipts">
      <CounterBoard initial={data} />
    </StaffShell>
  );
}
