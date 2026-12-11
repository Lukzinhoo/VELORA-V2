"use client";

import Link from "next/link";

import { useState } from "react";
import type { FormEvent } from "react";
import { VeloraLogo } from "../brand/velora-logo";

type LoginResponse = {
  success: boolean;
  data?: {
    user: {
      id: string;
      name: string | null;
      email: string;
    };
    session: {
      expiresAt: string;
    };
  };
  error?: {
    code: string;
    message: string;
  };
};

function EyeIcon({ visible }: { visible: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {visible ? (
        <>
          <path d="M3 3L21 21" />
          <path d="M10.5 10.5a2 2 0 002.8 2.8" />
          <path d="M9 5.4A11 11 0 0112 5c6 0 10 7 10 7a18 18 0 01-3 3.7" />
          <path d="M6.2 6.2C3.5 8.3 2 12 2 12s4 7 10 7a10 10 0 004-.8" />
        </>
      ) : (
        <>
          <path d="M2 12S6 5 12 5s10 7 10 7-4 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function FinancePreview() {
  return (
    <div className="finance-preview" aria-hidden="true">
      <div className="preview-top">
        <div>
          <span className="preview-label">
            Visão financeira
          </span>
          <strong>R$ 8.450,00</strong>
        </div>

        <span className="preview-growth">
          +12,8%
        </span>
      </div>

      <svg
        viewBox="0 0 460 170"
        className="preview-chart"
        fill="none"
      >
        <defs>
          <linearGradient
            id="chart-gradient"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop
              offset="0%"
              stopColor="#10B981"
              stopOpacity=".25"
            />
            <stop
              offset="100%"
              stopColor="#10B981"
              stopOpacity="0"
            />
          </linearGradient>
        </defs>

        {[25, 65, 105, 145].map((y) => (
          <line
            key={y}
            x1="0"
            y1={y}
            x2="460"
            y2={y}
            stroke="#25382F"
            strokeDasharray="4 6"
          />
        ))}

        <path
          d="M0 143C35 143 38 110 76 119S120 132 151 88S194 112 229 73S270 88 306 47S349 72 383 29S427 39 460 8V170H0Z"
          fill="url(#chart-gradient)"
        />

        <path
          d="M0 143C35 143 38 110 76 119S120 132 151 88S194 112 229 73S270 88 306 47S349 72 383 29S427 39 460 8"
          stroke="#10B981"
          strokeWidth="3"
          strokeLinecap="round"
        />

        <circle
          cx="456"
          cy="10"
          r="5"
          fill="#10B981"
        />
      </svg>

      <div className="preview-months">
        <span>Jul</span>
        <span>Ago</span>
        <span>Set</span>
        <span>Out</span>
        <span>Nov</span>
        <span>Dez</span>
      </div>

      <div className="preview-footer">
        <span>Seu futuro começa hoje.</span>
        <span>Dados ilustrativos</span>
      </div>
    </div>
  );
}

export function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [authenticated, setAuthenticated] =
    useState(false);
  const [userName, setUserName] = useState("");

  async function handleLogin(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setNotice("");

    if (!email.trim() || !password) {
      setError("Preencha seu e-mail e sua senha.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "x-velora-client": "web",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const result =
        (await response.json()) as LoginResponse;

      if (response.status === 429) {
        const seconds = Number(
          response.headers.get("Retry-After") ?? 0
        );

        const minutes = Math.max(
          1,
          Math.ceil(seconds / 60)
        );

        setError(
          `Muitas tentativas. Aguarde aproximadamente ${minutes} minuto(s).`
        );

        return;
      }

      if (response.status === 503) {
        setError(
          "O acesso está temporariamente indisponível."
        );

        return;
      }

      if (!response.ok || !result.success || !result.data) {
        setError(
          result.error?.message ??
          "Não foi possível entrar na sua conta."
        );

        return;
      }

      setUserName(
        result.data.user.name ??
        result.data.user.email
      );

      setPassword("");
      setAuthenticated(true);
      window.location.replace("/dashboard");

    } catch {
      setError(
        "Não foi possível conectar ao servidor. Tente novamente."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "x-velora-client": "web",
        },
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error("Logout failed");
      }

      setAuthenticated(false);
      setUserName("");
      setEmail("");
      setPassword("");

    } catch {
      setError(
        "Não foi possível encerrar a sessão. Tente novamente."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="brand-panel">
        <header className="brand-header">
          <VeloraLogo />
          <span className="brand-tag">
            GESTÃO PESSOAL
          </span>
        </header>

        <div className="brand-content">
          <div className="eyebrow">
            <span className="status-dot" />
            UM NOVO JEITO DE VIVER
          </div>

          <h1>
            Seu tempo.
            <br />
            Seu dinheiro.
            <br />
            <span>Sua vida.</span>
          </h1>

          <p className="brand-description">
            Organize suas finanças, planeje seus dias
            e conquiste seus objetivos.
            Tudo em um único lugar.
          </p>

          <FinancePreview />
        </div>

        <footer className="brand-footer">
          <ShieldIcon />
          <span>
            Desenvolvido com foco em segurança e privacidade.
          </span>
        </footer>
      </section>

      <section className="auth-panel">
        <div className="mobile-brand">
          <VeloraLogo />
        </div>

        <div className="auth-content">
          <div className="auth-eyebrow">
            SUA JORNADA COMEÇA AQUI
          </div>

          {authenticated ? (
            <div className="success-panel">
              <div className="success-icon">
                <ShieldIcon />
              </div>

              <h2>Olá, {userName}.</h2>

              <p className="auth-description">
                Sua autenticação foi concluída.
                Você está sendo direcionado
                para o seu painel principal.
              </p>

              {error && (
                <div className="form-error" role="alert">
                  {error}
                </div>
              )}

              <button
                className="primary-button"
                onClick={handleLogout}
                disabled={loading}
              >
                {loading ? "Saindo..." : "Sair da conta"}
              </button>
            </div>
          ) : (
            <>
              <h2>Bem-vindo de volta.</h2>

              <p className="auth-description">
                Entre na sua conta para continuar.
              </p>

              <form
                className="login-form"
                onSubmit={handleLogin}
              >
                <div className="field">
                  <label htmlFor="email">
                    E-mail
                  </label>

                  <input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="seu@email.com"
                    autoComplete="email"
                    value={email}
                    maxLength={254}
                    onChange={(event) =>
                      setEmail(event.target.value)
                    }
                    required
                    disabled={loading}
                  />
                </div>

                <div className="field">
                  <label htmlFor="password">
                    Senha
                  </label>

                  <div className="password-field">
                    <input
                      id="password"
                      name="password"
                      type={visible ? "text" : "password"}
                      placeholder="Digite sua senha"
                      autoComplete="current-password"
                      value={password}
                      maxLength={128}
                      onChange={(event) =>
                        setPassword(event.target.value)
                      }
                      required
                      disabled={loading}
                    />

                    <button
                      type="button"
                      className="eye-button"
                      aria-label={
                        visible
                          ? "Ocultar senha"
                          : "Mostrar senha"
                      }
                      aria-pressed={visible}
                      onClick={() =>
                        setVisible(!visible)
                      }
                    >
                      <EyeIcon visible={visible} />
                    </button>
                  </div>
                </div>

                <div className="forgot-row">
                  <Link href="/esqueci-minha-senha" className="text-button">Esqueceu sua senha?</Link>
                </div>

                {error && (
                  <div className="form-error" role="alert">
                    {error}
                  </div>
                )}

                {notice && (
                  <div className="form-notice" role="status">
                    {notice}
                  </div>
                )}

                <button
                  className="primary-button"
                  type="submit"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner" />
                      Entrando...
                    </>
                  ) : (
                    <>
                      Entrar
                      <span aria-hidden="true">→</span>
                    </>
                  )}
                </button>
              </form>

              <div className="auth-divider" />

              <p className="register-text">
                Ainda não tem uma conta?
                {" "}
                <Link href="/cadastro" className="text-button">
                  Criar conta
                </Link>
              </p>
            </>
          )}
        </div>

        <footer className="auth-footer">
          <span>© {new Date().getFullYear()} VELORA</span>
          <span>Seu futuro, suas escolhas.</span>
        </footer>
      </section>
    </main>
  );
}