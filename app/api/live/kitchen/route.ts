import { getStaff } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { sseResponse } from "@/lib/realtime";

/** Live stream for the kitchen screen (staff only). */
export async function GET(request: Request) {
  const me = await getStaff();
  if (!me || !can(me.role, "kitchen.view")) return new Response("Unauthorized", { status: 401 });
  return sseResponse(["kitchen", "menu"], request.signal);
}
