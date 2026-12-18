import { sseResponse } from "@/lib/realtime";

/** Live stream for one order's tracking page. Only says "changed"; no order data. */
export async function GET(request: Request, { params }: RouteContext<"/api/live/order/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  return sseResponse([`order:${id}`], request.signal);
}
