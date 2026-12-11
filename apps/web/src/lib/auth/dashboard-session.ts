import "server-only";
import { cache } from "react";

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSessionCookie } from "./cookies";
import { getCurrentSession } from "./auth.service";
import { isAuthEnvironmentAllowed } from "@/lib/security/auth-guard";

async function resolveDashboardSession() {
  await connection();
  if (!isAuthEnvironmentAllowed()) {
    redirect("/");
  }

  const token = await getSessionCookie();

  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    redirect("/");
  }

  const session = await getCurrentSession(token);

  if (!session) {
    redirect("/");
  }

  return session;
}

export const requireDashboardSession =
  cache(resolveDashboardSession);