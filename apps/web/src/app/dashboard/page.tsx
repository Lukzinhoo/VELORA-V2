import { Suspense } from "react";
import { requireDashboardSession } from "@/lib/auth/dashboard-session";
import Workspace from "@/components/dashboard/workspace";

async function DashboardContent() {
  await requireDashboardSession();
  return <Workspace section="overview"/>;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<p role="status">Carregando seu espaço...</p>}>
      <DashboardContent/>
    </Suspense>
  );
}