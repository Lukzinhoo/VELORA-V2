import "server-only";

import {
  isAuthEnvironmentAllowed,
} from "@/lib/security/auth-guard";

import { EmailError } from "./errors";

export const EMAIL_CONFIG = {
  applicationName: "VELORA",

  slogan:
    "Seu tempo. Seu dinheiro. Sua vida.",

  maxSubjectLength: 200,

  maxHtmlBytes: 128 * 1024,

  maxTextBytes: 32 * 1024,

  passwordResetPath: "/redefinir-senha",

  colors: {
    background: "#090D0C",
    surface: "#101713",
    primary: "#10B981",
    foreground: "#F8FAFC",
    muted: "#91A198",
    border: "#25372D",
  },
} as const;

export function assertEmailEnvironment(): void {

  if (
    process.env.NODE_ENV !== "development" ||
    !isAuthEnvironmentAllowed()
  ) {
    throw new EmailError(
      "EMAIL_UNAVAILABLE",
      "Servico de emails indisponivel."
    );
  }
}

export function getEmailOrigin(): string {

  assertEmailEnvironment();

  const configured = process.env.APP_ORIGIN;

  if (configured !== "http://localhost:3001") {

    throw new EmailError(
      "EMAIL_UNAVAILABLE",
      "Origem de email nao autorizada."
    );
  }

  return configured;
}