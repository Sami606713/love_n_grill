import type { Metadata } from "next";
import { Suspense } from "react";
import { getKitchenBoard } from "@/app/actions/kitchen";
import { KitchenBoard } from "@/components/kitchen/kitchen-board";
import { StaffShell } from "@/components/staff/staff-shell";
import { requirePermission } from "@/lib/auth";

export const metadata: Metadata = { title: "Kitchen · Love n' Grill", robots: { index: false } };

export default function KitchenPage() {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Loading kitchen…</div>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requirePermission("kitchen.view", "/kitchen");
  const board = await getKitchenBoard();
  const waiter = user.role === "waiter";
  return (
    <StaffShell
      user={user}
      active="kitchen"
      title={waiter ? "Service" : "Kitchen"}
      subtitle={waiter ? "Ready orders and customer requests, live" : "Every order from tables, takeaway and delivery, live"}
      flush
    >
      <KitchenBoard initial={board} />
    </StaffShell>
  );
}
