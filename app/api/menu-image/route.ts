import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getStaff } from "@/lib/auth";
import { can } from "@/lib/permissions";

/**
 * Issues short-lived upload tokens so the browser can send dish photos
 * straight to Vercel Blob (no size limit on our server). Staff with
 * menu.manage only; images only; 5 MB max.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const me = await getStaff();
        if (!me || !can(me.role, "menu.manage")) throw new Error("Not allowed");
        if (!pathname.startsWith("menu/")) throw new Error("Bad path");
        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
          maximumSizeInBytes: 5 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Upload failed" }, { status: 400 });
  }
}
