"use client";

import Link from "next/link";
import { clearWorkspaceCache } from "./workspace-cache";
import { usePathname } from "next/navigation";
import {
  useState,
  useRef,
  type ReactNode,
} from "react";

import { VeloraLogo } from "@/components/brand/velora-logo";

import styles from "./dashboard.module.css";

const navigation = [
  {
    name: "Visão geral",
    href: "/dashboard",
    icon: "home",
  },
  {
    name: "Transações",
    href: "/dashboard/transacoes",
    icon: "transactions",
  },
  {
    name: "Contas",
    href: "/dashboard/contas",
    icon: "wallet",
  },
  {
    name: "Cartões",
    href: "/dashboard/cartoes",
    icon: "card",
  },
  {
    name: "Orçamentos",
    href: "/dashboard/orcamentos",
    icon: "budget",
  },
  {
    name: "Metas",
    href: "/dashboard/metas",
    icon: "target",
  },
  {
    name: "Agenda",
    href: "/dashboard/agenda",
    icon: "calendar",
  },
  {
    name: "Tarefas",
    href: "/dashboard/tarefas",
    icon: "tasks",
  },
  {
    name: "Configurações",
    href: "/dashboard/configuracoes",
    icon: "settings",
  },
];

const paths: Record<string, ReactNode> = {
  home: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1"/>
      <rect x="14" y="3" width="7" height="7" rx="1"/>
      <rect x="3" y="14" width="7" height="7" rx="1"/>
      <rect x="14" y="14" width="7" height="7" rx="1"/>
    </>
  ),

  transactions: (
    <path d="M4 7h16l-4-4M20 17H4l4 4M20 7l-4 4M4 17l4-4"/>
  ),

  wallet: (
    <>
      <rect x="3" y="5" width="18" height="15" rx="3"/>
      <path d="M21 10h-6v5h6"/>
    </>
  ),

  card: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="3"/>
      <path d="M2 10h20M6 15h4"/>
    </>
  ),

  budget: (
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>
  ),

  target: (
    <>
      <circle cx="12" cy="12" r="9"/>
      <circle cx="12" cy="12" r="5"/>
      <circle cx="12" cy="12" r="1"/>
    </>
  ),

  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2"/>
      <path d="M7 3v4M17 3v4M3 10h18"/>
    </>
  ),

  tasks: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3"/>
      <path d="m7 12 3 3 7-7"/>
    </>
  ),

  settings: (
    <>
      <circle cx="12" cy="12" r="3"/>
      <circle cx="12" cy="12" r="9"/>
      <path d="M12 1v2M12 21v2M1 12h2M21 12h2"/>
    </>
  ),

  logout: (
    <path d="M10 3H4v18h6M9 12h12l-4-4M21 12l-4 4"/>
  ),

  menu: (
    <path d="M3 6h18M3 12h18M3 18h18"/>
  ),

  close: (
    <path d="m5 5 14 14M19 5 5 19"/>
  ),
};

export function DashboardIcon({
  name,
}: {
  name: string;
}) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] ?? paths.home}
    </svg>
  );
}

interface DashboardShellProps {
  children: ReactNode;

  user: {
    name: string | null;
    email: string;
  };
}

export default function DashboardShell({
  children,
  user,
}: DashboardShellProps) {
  const pathname = usePathname();

  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  const logoutLock = useRef(false);

  const name =
    user.name?.trim() || "Minha conta";

  const initial =
    name.charAt(0).toUpperCase();

  const currentPage =
    navigation.find(
      item => item.href === pathname
    )?.name ?? "Meu espaço";

  async function logout() {
    if (logoutLock.current) return;

    logoutLock.current = true;

    setLoggingOut(true);
    setError("");

    const controller = new AbortController();

    const timer = setTimeout(
      () => controller.abort(),
      15000
    );

    try {
      const response = await fetch(
        "/api/auth/logout",
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",

          headers: {
            "x-velora-client": "web",
          },

          signal: controller.signal,
        }
      );

      const data = await response.json();

      if (
        !response.ok ||
        data.success !== true
      ) {
        throw new Error("Logout failed");
      }

      clearWorkspaceCache();
      window.location.replace("/");
    } catch {
      setError(
        "Não foi possível sair. Tente novamente."
      );
    } finally {
      clearTimeout(timer);

      logoutLock.current = false;

      setLoggingOut(false);
    }
  }

  return (
    <div className={styles.shell}>

      {menuOpen && (
        <button
          className={styles.overlay}
          aria-label="Fechar menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        id="dashboard-navigation"
        className={`${styles.sidebar} ${
          menuOpen ? styles.sidebarOpen : ""
        }`}
      >

        <div className={styles.brand}>
          <Link
            href="/dashboard"
            aria-label="VELORA"
          >
            <VeloraLogo />
          </Link>

          <button
            className={styles.mobileClose}
            aria-label="Fechar menu"
            onClick={() => setMenuOpen(false)}
          >
            <DashboardIcon name="close" />
          </button>
        </div>

        <span className={styles.navLabel}>
          GERENCIAMENTO
        </span>

        <nav className={styles.navigation}>

          {navigation.map(item => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={null}
              aria-current={
                pathname === item.href
                  ? "page"
                  : undefined
              }
              className={`${styles.navItem} ${
                pathname === item.href
                  ? styles.active
                  : ""
              }`}
              onClick={() => setMenuOpen(false)}
            >
              <DashboardIcon name={item.icon} />

              <span>{item.name}</span>
            </Link>
          ))}

        </nav>

        <div className={styles.account}>

          <div className={styles.avatar}>
            {initial}
          </div>

          <div className={styles.accountInfo}>
            <strong>{name}</strong>
            <span>{user.email}</span>
          </div>

        </div>

        {error && (
          <p
            role="alert"
            className={styles.error}
          >
            {error}
          </p>
        )}

        <button
          className={styles.logout}
          onClick={logout}
          disabled={loggingOut}
        >
          <DashboardIcon name="logout" />

          {loggingOut
            ? "Saindo..."
            : "Sair da conta"}
        </button>

      </aside>

      <div className={styles.workspace}>

        <header className={styles.header}>

          <div className={styles.headerLeft}>

            <button
              className={styles.menuButton}
              aria-label="Abrir menu"
              aria-expanded={menuOpen}
              aria-controls="dashboard-navigation"
              onClick={() => setMenuOpen(true)}
            >
              <DashboardIcon name="menu" />
            </button>

            <span className={styles.breadcrumb}>
              Meu espaço / {currentPage}
            </span>

          </div>

          <div className={styles.environment}>
            <span />
            Development
          </div>

        </header>

        <main className={styles.content}>
          {children}
        </main>

      </div>

    </div>
  );
}