import type { Metadata } from "next";
import { Suspense } from "react";
import { MenuEditor } from "@/components/admin/menu-editor";
import { StaffShell } from "@/components/staff/staff-shell";
import { requirePermission } from "@/lib/auth";
import { getMenuForAdmin } from "@/lib/menu-admin";

export const metadata: Metadata = { title: "Menu editor · Love n' Grill", robots: { index: false } };

export default function MenuEditorPage() {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Loading menu…</div>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requirePermission("menu.manage", "/admin/menu");
  const data = await getMenuForAdmin();
  const live = data.dishes.filter((d) => !d.isHidden);
  return (
    <StaffShell
      user={user}
      active="menu"
      title="Menu editor"
      subtitle={`${live.length} dishes on the menu · ${live.filter((d) => !d.isAvailable).length} sold out · ${data.dishes.length - live.length} hidden`}
    >
      <MenuEditor data={data} blobReady={!!process.env.BLOB_READ_WRITE_TOKEN} />
    </StaffShell>
  );
}
