import { getSession } from "@/lib/session";
import { ghJson, handle, HttpError } from "@/lib/github";

/** Sign in with a GitHub personal access token (alternative to OAuth). */
export const POST = handle(async (req: Request) => {
  const { token } = (await req.json()) as { token?: string };
  if (!token?.trim()) throw new HttpError(400, "Token missing");
  const user = await ghJson<{ login: string; name: string | null; avatar_url: string }>(token.trim(), "/user").catch(() => {
    throw new HttpError(401, "GitHub rejected this token");
  });
  const session = await getSession();
  Object.assign(session, { token: token.trim(), login: user.login, name: user.name ?? user.login, avatar: user.avatar_url });
  await session.save();
  return Response.json({ login: user.login });
});
