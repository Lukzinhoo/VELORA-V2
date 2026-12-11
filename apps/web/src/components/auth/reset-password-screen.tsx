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
import resetStyles from "./reset-password.module.css";

type ScreenState =
  | "checking"
  | "invalid"
  | "idle"
  | "loading"
  | "error"
  | "success";

type IconName =
  | "lock"
  | "eye"
  | "eye-off"
  | "check"
  | "shield"
  | "arrow"
  | "alert"
  | "clock";

interface ApiResponse {
  success?: boolean;

  error?: {
    code?: string;
    message?: string;
  };
}

const TOKEN_PATTERN =
  /^[A-Za-z0-9_-]{43}$/;

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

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

      {name === "eye" && (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}

      {name === "eye-off" && (
        <>
          <path d="m3 3 18 18" />
          <path d="M10 5.2A12 12 0 0 1 12 5c6.5 0 10 7 10 7a15 15 0 0 1-3 3.8" />
          <path d="M6.5 6.5C3.5 8.5 2 12 2 12s3.5 7 10 7a11 11 0 0 0 5-1.2" />
        </>
      )}

      {name === "check" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12 3 3 5-6" />
        </>
      )}

      {name === "shield" && (
        <>
          <path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Z" />
          <path d="m9 12 2 2 4-4" />
        </>
      )}

      {name === "arrow" && (
        <>
          <path d="m12 5-7 7 7 7" />
          <path d="M5 12h14" />
        </>
      )}

      {name === "alert" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5" />
          <path d="M12 16h.01" />
        </>
      )}

      {name === "clock" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      )}
    </svg>
  );
}

function getPasswordStrength(password: string) {
  if (!password) {
    return 0;
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return 1;
  }

  let score = 2;

  if (password.length >= 16) {
    score++;
  }

  if (
    /[A-Za-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  ) {
    score++;
  }

  return Math.min(score, 4);
}

function formatRemaining(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainder
  ).padStart(2, "0")}`;
}

export default function ResetPasswordScreen() {
  const tokenRef = useRef<string | null>(null);

  const initialized = useRef(false);

  const submitting = useRef(false);

  const requestRef =
    useRef<AbortController | null>(null);

  const [state, setState] =
    useState<ScreenState>("checking");

  const [password, setPassword] = useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmation, setShowConfirmation] =
    useState(false);

  const [message, setMessage] = useState("");

  const [blockedUntil, setBlockedUntil] =
    useState(0);

  const [remaining, setRemaining] =
    useState(0);

  // Read the fragment once and remove it.
  // Never persist the token in browser storage.

  useEffect(() => {
    if (initialized.current) {
      return;
    }

    initialized.current = true;

    const fragment = window.location.hash;

    const params = new URLSearchParams(
      fragment.startsWith("#")
        ? fragment.slice(1)
        : fragment
    );

    const tokens = params.getAll("token");

    const candidate =
      tokens.length === 1
        ? tokens[0]
        : null;

    try {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname
      );
    } catch {
      tokenRef.current = null;

      queueMicrotask(() => {
        setState("invalid");
      });

      return;
    }

    if (
      !candidate ||
      !TOKEN_PATTERN.test(candidate)
    ) {
      tokenRef.current = null;

      queueMicrotask(() => {
        setState("invalid");
      });

      return;
    }

    tokenRef.current = candidate;

    queueMicrotask(() => {
      setState("idle");
    });
  }, []);

  useEffect(() => {
    if (!blockedUntil) {
      return;
    }

    const timer = window.setInterval(() => {
      const seconds = Math.max(
        0,
        Math.ceil(
          (blockedUntil - Date.now()) / 1000
        )
      );

      setRemaining(seconds);

      if (seconds === 0) {
        window.clearInterval(timer);
      }
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [blockedUntil]);

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
    };
  }, []);

  function clearPasswords() {
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmation(false);
  }

  function clearError() {
    if (
      state === "error" &&
      remaining === 0
    ) {
      setState("idle");
      setMessage("");
    }
  }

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

    const token = tokenRef.current;

    if (
      !token ||
      !TOKEN_PATTERN.test(token)
    ) {
      tokenRef.current = null;

      clearPasswords();
      setState("invalid");

      return;
    }

    if (
      password.length < MIN_PASSWORD_LENGTH ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      setState("error");

      setMessage(
        "A senha deve ter entre 12 e 128 caracteres."
      );

      return;
    }

    if (password !== confirmPassword) {
      setState("error");

      setMessage(
        "As senhas informadas não coincidem."
      );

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
        "/api/auth/reset-password",
        {
          method: "POST",

          credentials: "same-origin",

          cache: "no-store",

          headers: {
            "Content-Type": "application/json",
            "x-velora-client": "web",
          },

          body: JSON.stringify({
            token,
            password,
            confirmPassword,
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
                900,
                Math.ceil(retryHeader)
              )
            : 60;

        setBlockedUntil(
          Date.now() + seconds * 1000
        );

        setRemaining(seconds);

        setState("error");

        setMessage(
          "Muitas tentativas. Aguarde para tentar novamente."
        );

        return;
      }

      if (
        data?.error?.code ===
        "INVALID_RESET_TOKEN"
      ) {
        tokenRef.current = null;

        clearPasswords();
        setState("invalid");

        return;
      }

      if (response.status === 503) {
        setState("error");

        setMessage(
          "O serviço está temporariamente indisponível. Tente novamente mais tarde."
        );

        return;
      }

      if (response.status === 400) {
        setState("error");

        setMessage(
          "Confira os dados informados e tente novamente."
        );

        return;
      }

      if (
        !response.ok ||
        data?.success !== true
      ) {
        setState("error");

        setMessage(
          "Não foi possível redefinir sua senha. Tente novamente."
        );

        return;
      }

      tokenRef.current = null;

      clearPasswords();
      setMessage("");
      setState("success");

    } catch {
      setState("error");

      setMessage(
        "Não foi possível confirmar a redefinição. Se a senha tiver sido alterada, tente entrar com a nova senha."
      );

    } finally {
      window.clearTimeout(timeout);

      requestRef.current = null;
      submitting.current = false;
    }
  }

  const loading = state === "loading";

  const strength =
    getPasswordStrength(password);

  const passwordLengthValid =
    password.length >= MIN_PASSWORD_LENGTH &&
    password.length <= MAX_PASSWORD_LENGTH;

  const passwordsMatch =
    password.length > 0 &&
    password === confirmPassword;

  const strengthLabels = [
    "Força da senha",
    "Muito curta",
    "Razoável",
    "Boa",
    "Forte",
  ];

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
              SEGURANÇA DA CONTA
            </span>

            <h1>
              Um novo acesso.
              <br />
              <span>
                A mesma tranquilidade.
              </span>
            </h1>

            <p>
              Proteja sua conta e continue
              organizando seu tempo, suas
              finanças e sua vida.
            </p>

            <div className={styles.features}>
              <div className={styles.feature}>
                <div className={styles.featureIcon}>
                  <Icon name="shield" />
                </div>

                <div>
                  <strong>
                    Segurança em primeiro lugar
                  </strong>

                  <p>
                    Suas credenciais são protegidas.
                  </p>
                </div>
              </div>

              <div className={styles.feature}>
                <div className={styles.featureIcon}>
                  <Icon name="clock" />
                </div>

                <div>
                  <strong>
                    Links de uso único
                  </strong>

                  <p>
                    Validade limitada a 30 minutos.
                  </p>
                </div>
              </div>

              <div className={styles.feature}>
                <div className={styles.featureIcon}>
                  <Icon name="lock" />
                </div>

                <div>
                  <strong>
                    Controle do seu acesso
                  </strong>

                  <p>
                    Sessões anteriores são encerradas
                    após a redefinição.
                  </p>
                </div>
              </div>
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
              name={
                state === "success"
                  ? "check"
                  : state === "invalid"
                    ? "alert"
                    : "lock"
              }
              size={30}
            />
          </div>

          {state === "checking" ? (
            <div
              className={styles.heading}
              role="status"
            >
              <h2>Preparando seu acesso</h2>

              <p className={styles.description}>
                Verificando o formato do link...
              </p>

              <div className={resetStyles.loadingLine} />
            </div>

          ) : state === "invalid" ? (
            <div
              className={styles.successContent}
              role="status"
            >
              <span className={styles.smallLabel}>
                RECUPERAÇÃO DE ACESSO
              </span>

              <h2>Link indisponível</h2>

              <p className={styles.description}>
                Este link é inválido, expirou
                ou já foi utilizado.
                Solicite um novo link de recuperação.
              </p>

              <div className={styles.infoBox}>
                <Icon name="clock" size={20} />

                <p>
                  Os links de recuperação possuem
                  validade limitada e só podem
                  ser utilizados uma vez.
                </p>
              </div>

              <Link
                href="/esqueci-minha-senha"
                className={styles.primaryButton}
              >
                Solicitar novo link
              </Link>

              <Link
                href="/"
                className={styles.backLink}
              >
                <Icon name="arrow" size={17} />
                Voltar para o login
              </Link>
            </div>

          ) : state === "success" ? (
            <div
              className={styles.successContent}
              role="status"
              aria-live="polite"
            >
              <span className={styles.smallLabel}>
                SENHA ATUALIZADA
              </span>

              <h2>Senha redefinida!</h2>

              <p className={styles.description}>
                Sua senha foi alterada com sucesso.
                Você já pode acessar sua conta
                utilizando a nova senha.
              </p>

              <div className={styles.infoBox}>
                <Icon name="shield" size={20} />

                <p>
                  Para sua segurança, as sessões
                  anteriores foram encerradas.
                </p>
              </div>

              <Link
                href="/"
                className={styles.primaryButton}
              >
                Entrar na minha conta
              </Link>
            </div>

          ) : (
            <>
              <div className={styles.heading}>
                <span className={styles.smallLabel}>
                  SEGURANÇA DA CONTA
                </span>

                <h2>Crie sua nova senha</h2>

                <p className={styles.description}>
                  Escolha uma senha segura
                  para proteger sua conta.
                </p>
              </div>

              <form
                className={styles.form}
                onSubmit={handleSubmit}
                aria-busy={loading}
              >
                <div className={styles.field}>
                  <label htmlFor="reset-password">
                    Nova senha
                  </label>

                  <div className={styles.inputBox}>
                    <Icon name="lock" size={20} />

                    <input
                      id="reset-password"
                      name="password"
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      autoComplete="new-password"
                      autoCapitalize="none"
                      spellCheck={false}
                      minLength={MIN_PASSWORD_LENGTH}
                      maxLength={MAX_PASSWORD_LENGTH}
                      placeholder="Digite sua nova senha"
                      value={password}
                      disabled={loading}
                      required
                      aria-describedby="password-strength"
                      onChange={(event) => {
                        setPassword(event.target.value);
                        clearError();
                      }}
                    />

                    <button
                      type="button"
                      className={resetStyles.eyeButton}
                      aria-label={
                        showPassword
                          ? "Ocultar nova senha"
                          : "Mostrar nova senha"
                      }
                      aria-pressed={showPassword}
                      onClick={() => {
                        setShowPassword(
                          (current) => !current
                        );
                      }}
                    >
                      <Icon
                        name={
                          showPassword
                            ? "eye-off"
                            : "eye"
                        }
                        size={19}
                      />
                    </button>
                  </div>

                  <div
                    id="password-strength"
                    className={resetStyles.strength}
                    data-strength={strength}
                  >
                    <div
                      className={resetStyles.strengthBars}
                      aria-hidden="true"
                    >
                      {[1, 2, 3, 4].map((level) => (
                        <span
                          key={level}
                          data-active={strength >= level}
                        />
                      ))}
                    </div>

                    <span className={resetStyles.strengthLabel}>
                      {strengthLabels[strength]}
                    </span>
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor="reset-confirm-password">
                    Confirmar nova senha
                  </label>

                  <div className={styles.inputBox}>
                    <Icon name="lock" size={20} />

                    <input
                      id="reset-confirm-password"
                      name="confirmPassword"
                      type={
                        showConfirmation
                          ? "text"
                          : "password"
                      }
                      autoComplete="new-password"
                      autoCapitalize="none"
                      spellCheck={false}
                      maxLength={MAX_PASSWORD_LENGTH}
                      placeholder="Repita sua nova senha"
                      value={confirmPassword}
                      disabled={loading}
                      required
                      onChange={(event) => {
                        setConfirmPassword(
                          event.target.value
                        );

                        clearError();
                      }}
                    />

                    <button
                      type="button"
                      className={resetStyles.eyeButton}
                      aria-label={
                        showConfirmation
                          ? "Ocultar confirmação"
                          : "Mostrar confirmação"
                      }
                      aria-pressed={showConfirmation}
                      onClick={() => {
                        setShowConfirmation(
                          (current) => !current
                        );
                      }}
                    >
                      <Icon
                        name={
                          showConfirmation
                            ? "eye-off"
                            : "eye"
                        }
                        size={19}
                      />
                    </button>
                  </div>
                </div>

                <div className={resetStyles.requirements}>
                  <div
                    className={resetStyles.requirement}
                    data-valid={passwordLengthValid}
                  >
                    <Icon
                      name={
                        passwordLengthValid
                          ? "check"
                          : "lock"
                      }
                      size={15}
                    />

                    Entre 12 e 128 caracteres
                  </div>

                  <div
                    className={resetStyles.requirement}
                    data-valid={passwordsMatch}
                  >
                    <Icon
                      name={
                        passwordsMatch
                          ? "check"
                          : "lock"
                      }
                      size={15}
                    />

                    As senhas coincidem
                  </div>
                </div>

                {message && (
                  <div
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
                    loading ||
                    remaining > 0 ||
                    !passwordLengthValid ||
                    !passwordsMatch
                  }
                >
                  {loading ? (
                    <>
                      <span
                        className={styles.spinner}
                        aria-hidden="true"
                      />

                      Redefinindo...
                    </>
                  ) : remaining > 0 ? (
                    `Tente novamente em ${formatRemaining(
                      remaining
                    )}`
                  ) : (
                    "Redefinir senha"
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
            <Icon name="shield" size={15} />
            Redefinição protegida
          </div>
        </div>

        <footer className={styles.authFooter}>
          VELORA · Seu tempo. Seu dinheiro. Sua vida.
        </footer>
      </section>
    </main>
  );
}