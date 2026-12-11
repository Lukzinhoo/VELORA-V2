import "server-only";

import { cookies } from "next/headers";
import { AUTH_CONFIG } from "./config";

export async function setSessionCookie(
  token: string,
  expiresAt: Date,
): Promise<void> {
  const store = await cookies();

  store.set(
    AUTH_CONFIG.cookieName,
    token,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    },
  );
}

export async function getSessionCookie(): Promise<string | null> {
  const store = await cookies();

  return store.get(
    AUTH_CONFIG.cookieName,
  )?.value ?? null;
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();

  store.set(
    AUTH_CONFIG.cookieName,
    "",
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    },
  );
}