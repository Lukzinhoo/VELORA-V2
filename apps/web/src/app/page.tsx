import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { LoginScreen } from "@/components/auth/login-screen";

import { getSessionCookie } from "@/lib/auth/cookies";

import { getCurrentSession } from "@/lib/auth/auth.service";

import { isAuthEnvironmentAllowed } from "@/lib/security/auth-guard";

async function HomeContent() {
  await connection();
  if (isAuthEnvironmentAllowed()) {
    const token = await getSessionCookie();

    if (
      token &&
      /^[A-Za-z0-9_-]{43}$/.test(token)
    ) {
      const session = await getCurrentSession(token);

      if (session) {
        redirect("/dashboard");
      }
    }
  }

  return <LoginScreen />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: "100dvh",
            display: "grid",
            placeItems: "center",
            background: "#090d0c",
            color: "#91a198",
          }}
        >
          Carregando VELORA...
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}