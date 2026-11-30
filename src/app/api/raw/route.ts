import { NextRequest } from "next/server";
import { encPath, gh, handle, HttpError, repoPath, requireToken } from "@/lib/github";

const TYPES: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  webp: "image/webp", avif: "image/avif", bmp: "image/bmp", ico: "image/x-icon",
};

/**
 * Images referenced by a document, fetched with the user's token so they
 * also work in private repos. Only raster image types are served
 * (no SVG/HTML, which could run scripts on our origin).
 */
export const GET = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const q = req.nextUrl.searchParams;
  const path = q.get("path") ?? "";
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  if (!TYPES[ext] || path.startsWith("/") || path.split("/").some((s) => s === ".." || s === "")) {
    throw new HttpError(400, "Unsupported image path");
  }
  const ref = q.get("ref") || "HEAD";
  const res = await gh(token, `${repoPath(q.get("owner"), q.get("repo"))}/contents/${encPath(path)}?ref=${encodeURIComponent(ref)}`, {
    headers: { Accept: "application/vnd.github.raw" },
  });
  if (!res.ok) throw new HttpError(res.status, "Image not found");
  return new Response(res.body, {
    headers: {
      "Content-Type": TYPES[ext],
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
