import { getSession, oauthEnabled } from "@/lib/session";

export async function GET() {
  const s = await getSession();
  return Response.json({
    user: s.token ? { login: s.login, name: s.name, avatar: s.avatar } : null,
    oauthEnabled: oauthEnabled(),
  });
}
