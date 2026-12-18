import { sseResponse } from "@/lib/realtime";
import { findTable, tableTopic } from "@/lib/tables";

/** Live stream for one table: shared cart, orders, requests, sold-out items. */
export async function GET(request: Request, { params }: RouteContext<"/api/live/table/[code]">) {
  const { code } = await params;
  const table = await findTable(code);
  if (!table) return new Response("Not found", { status: 404 });
  return sseResponse([tableTopic(table.id), "menu"], request.signal);
}
