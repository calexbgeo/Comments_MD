import { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { ghJson } from "@/lib/github";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const session = await getSession();
  const fail = (e: string) => Response.redirect(new URL(`/?error=${encodeURIComponent(e)}`, req.url));
  if (!code || !state || state !== session.oauthState) return fail("invalid_oauth_state");
  session.oauthState = undefined;

  const res = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: new URL("/api/auth/callback", req.url).toString(),
    }),
  });
  const data = (await res.json()) as { access_token?: string; error?: string };
  if (!data.access_token) return fail(data.error ?? "oauth_failed");

  const user = await ghJson<{ login: string; name: string | null; avatar_url: string }>(data.access_token, "/user");
  Object.assign(session, { token: data.access_token, login: user.login, name: user.name ?? user.login, avatar: user.avatar_url });
  await session.save();
  return Response.redirect(new URL("/", req.url));
}
