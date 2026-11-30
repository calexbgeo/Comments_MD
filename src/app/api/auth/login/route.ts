import { NextRequest } from "next/server";
import { getSession, oauthEnabled } from "@/lib/session";
import { newId } from "@/lib/mdc";

export async function GET(req: NextRequest) {
  if (!oauthEnabled()) return Response.redirect(new URL("/?error=oauth_not_configured", req.url));
  const session = await getSession();
  session.oauthState = newId(24);
  await session.save();
  const u = new URL("https://github.com/login/oauth/authorize");
  u.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID!);
  u.searchParams.set("redirect_uri", new URL("/api/auth/callback", req.url).toString());
  // "repo" = public and private repos; set GITHUB_OAUTH_SCOPE="public_repo read:user" for public only.
  u.searchParams.set("scope", process.env.GITHUB_OAUTH_SCOPE || "repo read:user");
  u.searchParams.set("state", session.oauthState);
  return Response.redirect(u);
}
