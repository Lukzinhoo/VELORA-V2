import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireDashboardSession } from "@/lib/auth/dashboard-session";
import Workspace from "@/components/dashboard/workspace";

const sections = new Set([
  "transacoes",
  "contas",
  "cartoes",
  "orcamentos",
  "metas",
  "agenda",
  "tarefas",
  "configuracoes",
]);

type Props = {
  params: Promise<{ section: string }>;
};

async function SectionContent({ params }: Props) {
  await requireDashboardSession();

  const { section } = await params;

  if (!sections.has(section)) notFound();

  return <Workspace section={section}/>;
}

export default function SectionPage(props: Props) {
  return (
    <Suspense fallback={<p role="status">Carregando módulo...</p>}>
      <SectionContent {...props}/>
    </Suspense>
  );
}