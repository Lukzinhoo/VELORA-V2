"use client";

import Link from "next/link";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { VeloraLogo } from
  "@/components/brand/velora-logo";

import styles from "./forgot-password.module.css";

type ScreenState =
  | "idle"
  | "loading"
  | "success"
  | "error";

type IconName =
  | "mail"
  | "shield"
  | "clock"
  | "lock"
  | "arrow"
  | "check";

interface ApiResponse {
  success?: boolean;

  error?: {
    code?: string;
    message?: string;
  };
}

function Icon({
  name,
  size = 22,
}: {
  name: IconName;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === "mail" && (
        <>
          <rect
            x="3"
            y="5"
            width="18"
            height="14"
            rx="3"
          />
          <path d="m4 7 8 6 8-6" />
        </>
      )}

      {name === "shield" && (
        <>
          <path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Z" />
          <path d="m9 12 2 2 4-4" />
        </>
      )}

      {name === "clock" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      )}

      {name === "lock" && (
        <>
          <rect
            x="5"
            y="10"
            width="14"
            height="11"
            rx="3"
          />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          <path d="M12 14v3" />
        </>
      )}

      {name === "arrow" && (
        <>
          <path d="m12 5-7 7 7 7" />
          <path d="M5 12h14" />
        </>
      )}

      {name === "check" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12 3 3 5-6" />
        </>
      )}
    </svg>
  );
}

const features: {
  icon: IconName;
  title: string;
  description: string;
}[] = [
  {
    icon: "shield",
    title: "Recuperação segura",
    description:
      "Proteção em todas as etapas do processo.",
  },
  {
    icon: "clock",
    title: "Validade limitada",
    description:
      "Links de recuperação válidos por 30 minutos.",
  },
  {
    icon: "lock",
    title: "Privacidade em primeiro lugar",
    description:
      "Seus dados e suas credenciais protegidos.",
  },
];

function formatRemaining(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainder
  ).padStart(2, "0")}`;
}

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");

  const [state, setState] =
    useState<ScreenState>("idle");

  const [message, setMessage] = useState("");

  const [blockedUntil, setBlockedUntil] =
    useState(0);

  const [remaining, setRemaining] =
    useState(0);

  const submitting = useRef(false);

  const requestRef =
    useRef<AbortController | null>(null);

  useEffect(() => {
    if (!blockedUntil) {
      return;
    }

    function updateRemaining() {
      const seconds = Math.max(
        0,
        Math.ceil(
          (blockedUntil - Date.now()) / 1000
        )
      );

      setRemaining(seconds);
    }

    const timer = window.setInterval(
      updateRemaining,
      1000
    );

    return () => {
      window.clearInterval(timer);
    };
  }, [blockedUntil]);

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
    };
  }, []);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      submitting.current ||
      Date.now() < blockedUntil
    ) {
      return;
    }

    const normalizedEmail =
      email.trim().toLowerCase();

    if (
      !normalizedEmail ||
      normalizedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        normalizedEmail
      )
    ) {
      setState("error");
      setMessage("Informe um e-mail válido.");
      return;
    }

    submitting.current = true;

    setState("loading");
    setMessage("");

    const controller = new AbortController();

    requestRef.current = controller;

    const timeout = window.setTimeout(
      () => controller.abort(),
      30000
    );

    try {
      const response = await fetch(
        "/api/auth/forgot-password",
        {
          method: "POST",

          credentials: "same-origin",

          cache: "no-store",

          headers: {
            "Content-Type": "application/json",
            "x-velora-client": "web",
          },

          body: JSON.stringify({
            email: normalizedEmail,
          }),

          signal: controller.signal,
        }
      );

      const data: ApiResponse | null =
        await response.json().catch(() => null);

      if (response.status === 429) {
        const retryHeader = Number(
          response.headers.get("Retry-After")
        );

        const seconds =
          Number.isFinite(retryHeader) &&
          retryHeader > 0
            ? Math.min(
                3600,
                Math.ceil(retryHeader)
              )
            : 60;

        setBlockedUntil(
          Date.now() + seconds * 1000
        );

        setRemaining(seconds);

        setState("error");

        setMessage(
          "Muitas tentativas. Aguarde o tempo indicado para tentar novamente."
        );

        return;
      }

      if (response.status === 503) {
        setState("error");

        setMessage(
          "A recuperação está temporariamente indisponível. Tente novamente mais tarde."
        );

        return;
      }

      if (response.status === 400) {
        setState("error");

        setMessage(
          "Confira o e-mail informado e tente novamente."
        );

        return;
      }

      if (!response.ok || data?.success !== true) {
        setState("error");

        setMessage(
          "Não foi possível processar sua solicitação. Tente novamente."
        );

        return;
      }

      setEmail("");
      setState("success");
      setMessage("");
    } catch {
      setState("error");

      setMessage(
        "Não foi possível conectar ao serviço. Verifique sua conexão e tente novamente."
      );
    } finally {
      window.clearTimeout(timeout);

      requestRef.current = null;
      submitting.current = false;
    }
  }

  const loading = state === "loading";
  const success = state === "success";

  return (
    <main className={styles.page}>
      <section className={styles.brandPanel}>
        <div className={styles.brandGlow} />

        <div className={styles.brandContent}>
          <div className={styles.logo}>
            <VeloraLogo />
          </div>

          <div className={styles.brandCopy}>
            <span className={styles.eyebrow}>
              <span className={styles.dot} />
              SEGURANÇA E PRIVACIDADE
            </span>

            <h1>
              Sua vida organizada.
              <br />
              <span>Seu acesso protegido.</span>
            </h1>

            <p>
              Recupere o acesso à sua conta com
              segurança e continue no controle da
              sua rotina.
            </p>

            <div className={styles.features}>
              {features.map((feature) => (
                <div
                  key={feature.title}
                  className={styles.feature}
                >
                  <div className={styles.featureIcon}>
                    <Icon name={feature.icon} />
                  </div>

                  <div>
                    <strong>{feature.title}</strong>

                    <p>{feature.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <footer className={styles.brandFooter}>
            Seu tempo. Seu dinheiro. Sua vida.
          </footer>
        </div>
      </section>

      <section className={styles.authPanel}>
        <div className={styles.mobileLogo}>
          <VeloraLogo />
        </div>

        <div className={styles.card}>
          <div className={styles.iconBox}>
            <Icon
              name={success ? "check" : "mail"}
              size={30}
            />
          </div>

          {success ? (
            <div
              className={styles.successContent}
              role="status"
              aria-live="polite"
            >
              <span className={styles.smallLabel}>
                SOLICITAÇÃO PROCESSADA
              </span>

              <h2>Solicitação recebida!</h2>

              <p className={styles.description}>
                Se existir uma conta elegível,
                as instruções de recuperação
                serão processadas.
              </p>

              <div className={styles.infoBox}>
                <Icon name="shield" size={20} />

                <p>
                  Por segurança, não informamos
                  se um e-mail está cadastrado.
                </p>
              </div>

              <Link
                href="/"
                className={styles.primaryButton}
              >
                Voltar para o login
              </Link>

              <button
                type="button"
                className={styles.textButton}
                onClick={() => {
                  setState("idle");
                  setMessage("");
                }}
              >
                Informar outro e-mail
              </button>
            </div>
          ) : (
            <>
              <div className={styles.heading}>
                <span className={styles.smallLabel}>
                  RECUPERAÇÃO DE ACESSO
                </span>

                <h2>Esqueceu sua senha?</h2>

                <p className={styles.description}>
                  Informe o e-mail associado à sua
                  conta para recuperar seu acesso.
                </p>
              </div>

              <form
                className={styles.form}
                onSubmit={handleSubmit}
                aria-busy={loading}
              >
                <div className={styles.field}>
                  <label htmlFor="recovery-email">
                    E-mail
                  </label>

                  <div className={styles.inputBox}>
                    <Icon name="mail" size={20} />

                    <input
                      id="recovery-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      maxLength={254}
                      placeholder="Digite seu e-mail"
                      value={email}
                      disabled={loading}
                      required
                      aria-describedby={
                        message
                          ? "recovery-message"
                          : undefined
                      }
                      onChange={(event) => {
                        setEmail(event.target.value);

                        if (
                          state === "error" &&
                          remaining === 0
                        ) {
                          setState("idle");
                          setMessage("");
                        }
                      }}
                    />
                  </div>
                </div>

                {message && (
                  <div
                    id="recovery-message"
                    className={styles.errorBox}
                    role="alert"
                  >
                    {message}
                  </div>
                )}

                <button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={
                    loading || remaining > 0
                  }
                >
                  {loading ? (
                    <>
                      <span
                        className={styles.spinner}
                        aria-hidden="true"
                      />

                      Processando...
                    </>
                  ) : remaining > 0 ? (
                    `Tente novamente em ${formatRemaining(
                      remaining
                    )}`
                  ) : (
                    "Recuperar senha"
                  )}
                </button>
              </form>

              <Link
                href="/"
                className={styles.backLink}
              >
                <Icon name="arrow" size={17} />

                Voltar para o login
              </Link>
            </>
          )}

          <div className={styles.securityNote}>
            <Icon name="lock" size={15} />

            Recuperação protegida
          </div>
        </div>

        <footer className={styles.authFooter}>
          VELORA · Seu tempo. Seu dinheiro. Sua vida.
        </footer>
      </section>
    </main>
  );
}