import { getStaff } from "@/lib/auth";
import { getOrdersForExport, resolveRange } from "@/lib/analytics";
import { can } from "@/lib/permissions";

/** CSV of every order in the selected range (opens in Excel / Google Sheets). */
export async function GET(request: Request) {
  const me = await getStaff();
  if (!me || !can(me.role, "reports.view")) return new Response("Unauthorized", { status: 401 });

  const sp = new URL(request.url).searchParams;
  const range = resolveRange(sp.get("range") ?? undefined, sp.get("from") ?? undefined, sp.get("to") ?? undefined);
  const rows = await getOrdersForExport(range);

  const headers = ["order_no", "placed_at", "type", "status", "payment_method", "payment_status", "subtotal", "delivery_fee", "tax", "total", "customer"];
  // Quote every cell; neutralise leading = + - @ so spreadsheets don't run formulas.
  const cell = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => cell(r[h])).join(","))].join("\r\n");

  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lovengrill-orders-${range.fromDay}_to_${range.toDay}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
