import { NextRequest } from "next/server";
import { ghJson, handle, repoPath, requireToken, validDocPath } from "@/lib/github";

type GhCommit = {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name: string; date: string } };
  author: { login: string; avatar_url: string } | null;
};

/** Version history of one document = git commits touching it. */
export const GET = handle(async (req: NextRequest) => {
  const token = await requireToken();
  const q = req.nextUrl.searchParams;
  const path = validDocPath(q.get("path"));
  const ref = q.get("ref") ?? "main";
  const list = await ghJson<GhCommit[]>(
    token,
    `${repoPath(q.get("owner"), q.get("repo"))}/commits?path=${encodeURIComponent(path)}&sha=${encodeURIComponent(ref)}&per_page=50`,
  );
  return Response.json({
    commits: list.map((c) => ({
      sha: c.sha,
      url: c.html_url,
      message: c.commit.message,
      author: c.author?.login ?? c.commit.author.name,
      avatar: c.author?.avatar_url,
      date: c.commit.author.date,
    })),
  });
});
