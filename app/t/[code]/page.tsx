import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TableApp } from "@/components/table/table-app";
import { getMenu } from "@/lib/menu";
import { findTable } from "@/lib/tables";

export const metadata: Metadata = { title: "Your table · Love n' Grill", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#0b0908", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function TablePage({ params }: PageProps<"/t/[code]">) {
  return (
    <Suspense fallback={<Splash />}>
      <Content params={params} />
    </Suspense>
  );
}

function Splash() {
  return (
    <div data-brand="grill" className="grid flex-1 place-items-center">
      <p className="animate-pulse font-display text-4xl uppercase">
        Love<span className="mx-1 text-accent">n&apos;</span>Grill
      </p>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/t/[code]">["params"] }) {
  const { code } = await params;
  const [table, menu] = await Promise.all([findTable(code.toUpperCase()), getMenu()]);
  if (!table) notFound();
  return <TableApp code={table.qrCode} tableNumber={table.number} menu={menu} />;
}
