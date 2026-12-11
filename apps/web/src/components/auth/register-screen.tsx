"use client";

import Link from "next/link";
import { useState, useRef } from "react";
import type { FormEvent } from "react";
import { VeloraLogo } from "../brand/velora-logo";

type RegisterResponse = {
  success: boolean;
  data?: {
    user: {
      id: string;
      name: string | null;
      email: string;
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

function CheckIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

function FeatureIcon({
  type,
}: {
  type: "wallet" | "calendar" | "target" | "shield";
}) {
  return (
    <svg
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {type === "wallet" && (
        <>
          <rect x="3" y="5" width="18" height="15" rx="3" />
          <path d="M3 8h18M16 13h5" />
          <circle cx="16" cy="13" r="1" />
        </>
      )}

      {type === "calendar" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M7 3v4M17 3v4M3 10h18" />
          <path d="m8 15 2 2 5-5" />
        </>
      )}

      {type === "target" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1" />
        </>
      )}

      {type === "shield" && (
        <>
          <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
          <path d="m9 12 2 2 4-4" />
        </>
      )}
    </svg>
  );
}

const features = [
  {
    type: "wallet",
    title: "Controle suas finanças",
    description:
      "Organize receitas, despesas e cartões.",
  },
  {
    type: "calendar",
    title: "Planeje seus dias",
    description:
      "Reúna compromissos, tarefas e lembretes.",
  },
  {
    type: "target",
    title: "Conquiste seus objetivos",
    description:
      "Acompanhe suas metas e sua evolução.",
  },
] as const;

function PasswordStrength({
  password,
}: {
  password: string;
}) {
  const checks = [
    password.length >= 12,
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /[0-9]/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ];

  const score = checks.filter(Boolean).length;

  const level =
    password.length < 12 || score <= 2
      ? "weak"
      : score <= 3
        ? "medium"
        : "strong";

  const label =
    !password
      ? "Mínimo de 12 caracteres"
      : level === "weak"
        ? "Senha fraca"
        : level === "medium"
          ? "Senha moderada"
          : "Boa combinação de caracteres";

  return (
    <div
      className={`password-strength ${level}`}
      id="password-strength"
    >
      <div
        className="strength-bars"
        aria-hidden="true"
      >
        {[1, 2, 3, 4, 5].map((item) => (
          <span
            key={item}
            className={
              score >= item ? "filled" : ""
            }
          />
        ))}
      </div>

      <span aria-live="polite">
        {label}
      </span>
    </div>
  );
}

export function RegisterScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [visible, setVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] =
    useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState(false);

  const submitting = useRef(false);

  const passwordsMatch =
    confirmPassword.length > 0 &&
    password === confirmPassword;

  async function handleRegister(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting.current) return;

    setError("");

    if (name.trim().length < 2) {
      setError("Informe seu nome completo.");
      return;
    }

    if (!email.trim()) {
      setError("Informe seu e-mail.");
      return;
    }

    if (password.length < 12) {
      setError(
        "Sua senha deve ter pelo menos 12 caracteres."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }

    submitting.current = true;
    setLoading(true);

    try {
      const response = await fetch(
        "/api/auth/register",
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "x-velora-client": "web",
          },
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password,
            confirmPassword,
          }),
          signal: AbortSignal.timeout(30000),
        }
      );

      const result =
        (await response.json()) as RegisterResponse;

      if (response.status === 429) {
        const retryAfter = Number(
          response.headers.get("Retry-After")
        );

        if (
          Number.isFinite(retryAfter) &&
          retryAfter > 0
        ) {
          const minutes = Math.ceil(
            retryAfter / 60
          );

          setError(
            `Muitas tentativas. Aguarde aproximadamente ${minutes} minuto(s).`
          );
        } else {
          setError(
            "Muitas tentativas. Tente novamente mais tarde."
          );
        }

        return;
      }

      if (response.status === 409) {
        setError(
          "Não foi possível criar a conta com esses dados. Tente entrar ou recuperar sua senha."
        );
        return;
      }

      if (response.status === 503) {
        setError(
          "O cadastro está temporariamente indisponível."
        );
        return;
      }

      if (
        !response.ok ||
        !result.success ||
        !result.data?.user
      ) {
        setError(
          response.status === 400
            ? "Confira os dados informados e tente novamente."
            : "Não foi possível concluir o cadastro."
        );

        return;
      }

      setPassword("");
      setConfirmPassword("");
      setVisible(false);
      setConfirmVisible(false);
      setCompleted(true);

    } catch {
      setError(
        "Não foi possível confirmar o cadastro. Verifique sua conexão. Se necessário, tente entrar antes de repetir."
      );
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <main className="login-page register-page">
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
            SEU FUTURO COMEÇA AGORA
          </div>

          <h1>
            Mais controle.
            <br />
            Mais equilíbrio.
            <br />
            <span>Mais liberdade.</span>
          </h1>

          <p className="brand-description">
            Um novo jeito de organizar sua vida.
            Tudo o que você precisa, em um único lugar.
          </p>

          <div className="register-features">
            {features.map((feature) => (
              <div
                className="register-feature"
                key={feature.type}
              >
                <div className="feature-icon">
                  <FeatureIcon type={feature.type} />
                </div>

                <div>
                  <strong>{feature.title}</strong>
                  <p>{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <footer className="brand-footer">
          <FeatureIcon type="shield" />

          <span>
            Desenvolvido com foco em segurança e privacidade.
          </span>
        </footer>
      </section>

      <section className="auth-panel">
        <div className="mobile-brand">
          <VeloraLogo />
        </div>

        <div className="auth-content register-content">
          {completed ? (
            <div className="success-panel">
              <div className="success-icon">
                <CheckIcon />
              </div>

              <div className="auth-eyebrow">
                BEM-VINDO AO VELORA
              </div>

              <h2>Conta criada!</h2>

              <p className="auth-description">
                Seu cadastro foi concluído.
                Entre com seu e-mail e sua senha
                para começar.
              </p>

              <Link
                href="/"
                className="primary-button"
              >
                Ir para o login
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          ) : (
            <>
              <Link
                href="/"
                className="back-link"
              >
                <span aria-hidden="true">←</span>
                Voltar para o login
              </Link>

              <div className="auth-eyebrow">
                COMECE SUA JORNADA
              </div>

              <h2>Crie sua conta.</h2>

              <p className="auth-description">
                Dê o primeiro passo para transformar
                sua rotina.
              </p>

              <form
                className="login-form register-form"
                onSubmit={handleRegister}
              >
                <div className="field">
                  <label htmlFor="register-name">
                    Nome completo
                  </label>

                  <input
                    id="register-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Seu nome completo"
                    value={name}
                    minLength={2}
                    maxLength={100}
                    required
                    disabled={loading}
                    onChange={(event) =>
                      setName(event.target.value)
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="register-email">
                    E-mail
                  </label>

                  <input
                    id="register-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="seu@email.com"
                    value={email}
                    maxLength={254}
                    required
                    disabled={loading}
                    onChange={(event) =>
                      setEmail(event.target.value)
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="register-password">
                    Senha
                  </label>

                  <div className="password-field">
                    <input
                      id="register-password"
                      name="password"
                      type={visible ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Crie uma senha"
                      value={password}
                      minLength={12}
                      maxLength={128}
                      required
                      disabled={loading}
                      aria-describedby="password-strength"
                      onChange={(event) =>
                        setPassword(event.target.value)
                      }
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

                  <PasswordStrength password={password} />
                </div>

                <div className="field">
                  <label htmlFor="confirm-password">
                    Confirmar senha
                  </label>

                  <div className="password-field">
                    <input
                      id="confirm-password"
                      name="confirmPassword"
                      type={
                        confirmVisible
                          ? "text"
                          : "password"
                      }
                      autoComplete="new-password"
                      placeholder="Repita sua senha"
                      value={confirmPassword}
                      maxLength={128}
                      required
                      disabled={loading}
                      aria-invalid={
                        confirmPassword.length > 0 &&
                        !passwordsMatch
                      }
                      onChange={(event) =>
                        setConfirmPassword(
                          event.target.value
                        )
                      }
                    />

                    <button
                      type="button"
                      className="eye-button"
                      aria-label={
                        confirmVisible
                          ? "Ocultar confirmação"
                          : "Mostrar confirmação"
                      }
                      aria-pressed={confirmVisible}
                      onClick={() =>
                        setConfirmVisible(
                          !confirmVisible
                        )
                      }
                    >
                      <EyeIcon visible={confirmVisible} />
                    </button>
                  </div>

                  {confirmPassword && (
                    <div
                      className={
                        passwordsMatch
                          ? "password-match valid"
                          : "password-match invalid"
                      }
                      aria-live="polite"
                    >
                      {passwordsMatch && <CheckIcon />}

                      {passwordsMatch
                        ? "As senhas coincidem."
                        : "As senhas não coincidem."}
                    </div>
                  )}
                </div>

                {error && (
                  <div
                    className="form-error"
                    role="alert"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="primary-button"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner" />
                      Criando conta...
                    </>
                  ) : (
                    <>
                      Criar minha conta
                      <span aria-hidden="true">→</span>
                    </>
                  )}
                </button>
              </form>

              <div className="auth-divider" />

              <p className="register-text">
                Já possui uma conta?
                {" "}
                <Link
                  href="/"
                  className="text-button"
                >
                  Entrar
                </Link>
              </p>
            </>
          )}
        </div>

        <footer className="auth-footer">
          <span>© 2026 VELORA</span>
          <span>Seu futuro, suas escolhas.</span>
        </footer>
      </section>
    </main>
  );
}