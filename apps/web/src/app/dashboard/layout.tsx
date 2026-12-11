import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import { WorkspaceProvider } from "@/components/dashboard/workspace-context";

import { requireDashboardSession } from "@/lib/auth/dashboard-session";

export const metadata: Metadata = {
  title: "Meu espaço | VELORA",

  robots: {
    index: false,
    follow: false,
  },

  referrer: "no-referrer",
};

async function ProtectedDashboard({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireDashboardSession();

  return (
    <WorkspaceProvider ownerId={session.user.id}><DashboardShell
      user={{
        name: session.user.name,
        email: session.user.email,
      }}
    >
      {children}
    </DashboardShell></WorkspaceProvider>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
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
          Carregando seu espaço...
        </div>
      }
    >
      <ProtectedDashboard>
        {children}
      </ProtectedDashboard>
    </Suspense>
  );
}