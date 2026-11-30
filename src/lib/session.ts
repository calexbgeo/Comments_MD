import "server-only";
import { cookies } from "next/headers";
import { getIronSession } from "iron-session";

export type SessionData = {
  token?: string;
  login?: string;
  name?: string;
  avatar?: string;
  oauthState?: string;
};

function password(): string {
  const p = process.env.SESSION_SECRET;
  if (!p || p.length < 32) {
    throw new Error("SESSION_SECRET must be set (at least 32 characters). See README.");
  }
  return p;
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), {
    password: password(),
    cookieName: "mdc_session",
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
    },
  });
}

export const oauthEnabled = () =>
  Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
