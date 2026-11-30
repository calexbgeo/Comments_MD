import { NextRequest } from "next/server";
import { ghJson, handle, repoPath, requireToken } from "@/lib/github";

/** Repo info, used when connecting a project. */
export const GET = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const q = req.nextUrl.searchParams;
  const r = await ghJson<{
    full_name: string; default_branch: string; private: boolean; html_url: string;
    permissions?: { push?: boolean };
  }>(token, repoPath(q.get("owner"), q.get("repo")));
  return Response.json({
    fullName: r.full_name,
    defaultBranch: r.default_branch,
    private: r.private,
    url: r.html_url,
    canPush: Boolean(r.permissions?.push),
  });
});
