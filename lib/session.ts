import { cookies } from "next/headers";
import { getIronSession, SessionOptions } from "iron-session";

export interface SessionData {
  userId?: number;
  steamId?: string;
  username?: string;
  avatar?: string;
  /** Steam region code for pricing (e.g. us, de, gb) */
  currency?: string;
}

const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET ?? "change-me-in-production-min-32-chars",
  cookieName: "steamless-session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 7, // 1 week
    sameSite: "lax" as const,
  },
};

export async function getSession() {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}
