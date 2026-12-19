import type { Metadata } from "next";
import { asc, eq, inArray } from "drizzle-orm";
import { Suspense } from "react";
import { PrintButton } from "@/components/staff/print-button";
import { requirePermission } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { brandedQrSvg } from "@/lib/qr-art";
import { siteUrl, tableUrl } from "@/lib/tables";

export const metadata: Metadata = { title: "Print table stands · Staff", robots: { index: false } };

export default function PrintPage({ searchParams }: PageProps<"/admin/tables/print">) {
  return (
    <Suspense fallback={<div className="p-10 text-muted">Preparing stands…</div>}>
      <Stands searchParams={searchParams} />
    </Suspense>
  );
}

async function Stands({ searchParams }: { searchParams: PageProps<"/admin/tables/print">["searchParams"] }) {
  await requirePermission("tables.manage", "/admin/tables/print");
  const sp = await searchParams;
  const ids = typeof sp.ids === "string" ? sp.ids.split(",").map(Number).filter(Number.isInteger) : [];

  const [tables, base] = await Promise.all([
    db
      .select()
      .from(schema.diningTables)
      .where(ids.length ? inArray(schema.diningTables.id, ids) : eq(schema.diningTables.isActive, true))
      .orderBy(asc(schema.diningTables.number)),
    siteUrl(),
  ]);

  const stands = tables.map((t) => ({ ...t, url: tableUrl(base, t.qrCode), svg: brandedQrSvg(tableUrl(base, t.qrCode)) }));

  return (
    <div className="min-h-svh bg-[#e9e2d8] px-6 py-8 text-[#0b0908] print:bg-white print:p-0">
      <style>{`@page { size: A4; margin: 10mm; } @media print { [data-brand] { background: white !important; } }`}</style>
      <div className="mx-auto mb-6 flex max-w-[190mm] items-center justify-between print:hidden">
        <p className="font-semibold">
          {stands.length} stand{stands.length === 1 ? "" : "s"} · cut along the edges, fold or slide into an acrylic holder.
        </p>
        <PrintButton />
      </div>

      {stands.length === 0 && <p className="text-center">No tables to print. Add tables first.</p>}

      <div className="mx-auto grid max-w-[190mm] grid-cols-2 gap-[6mm]">
        {stands.map((t) => (
          <section
            key={t.id}
            className="flex h-[135mm] break-inside-avoid flex-col items-center justify-between overflow-hidden rounded-[6mm] border-2 border-dashed border-[#0b0908]/30 bg-[#0b0908] p-[7mm] text-center text-[#f7efe5]"
          >
            <div>
              <p className="font-grill text-[9mm] uppercase leading-none">
                Love<span className="text-[#ff4d1a]"> n&apos; </span>Grill
              </p>
              <p className="mt-[1.5mm] text-[3mm] font-bold uppercase tracking-[0.3em] text-[#ffb21a]">
                ☕ Love n&apos; Brew inside
              </p>
            </div>

            <div className="rounded-[5mm] bg-white p-[1mm] shadow-[0_0_0_1.5mm_#ff4d1a]">
              <div className="size-[56mm] [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: t.svg }} />
            </div>

            <div>
              <p className="font-grill text-[7mm] uppercase leading-tight">Scan · Order · Relax</p>
              <p className="mt-[1mm] text-[3mm] text-[#a8978a]">🍕 Order from your phone · ⏱ live timer · 📶 free Wi-Fi</p>
            </div>

            <div className="flex w-full items-end justify-between border-t border-[#f7efe5]/20 pt-[3mm]">
              <div className="text-left">
                <p className="text-[2.6mm] font-bold uppercase tracking-[0.25em] text-[#a8978a]">Table</p>
                <p className="font-grill text-[12mm] leading-none text-[#ff4d1a]">{String(t.number).padStart(2, "0")}</p>
              </div>
              <div className="text-right">
                <p className="text-[2.6mm] font-bold uppercase tracking-[0.25em] text-[#a8978a]">No app needed</p>
                <p className="text-[3.2mm] font-semibold">Point your camera here ↑</p>
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
