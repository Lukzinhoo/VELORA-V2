import "server-only";

import {
  assertEmailEnvironment,
} from "./config";

import {
  EmailError,
} from "./errors";

import {
  RESEND_DELIVERY_ENABLED,
  assertResendEnvironment,
  getResendCredentials,
} from "./resend/config";

export type EmailProvider =
  | "mock"
  | "resend";

export interface EmailProviderConfig {
  provider: EmailProvider;
  simulated: boolean;
}

export function getEmailProviderConfig():
  EmailProviderConfig {

  assertEmailEnvironment();

  const provider =
    process.env.EMAIL_PROVIDER ?? "mock";

  const liveEnabled =
    process.env.RESEND_LIVE_ENABLED ?? "false";

  if (
    liveEnabled !== "true" &&
    liveEnabled !== "false"
  ) {

    throw new EmailError(
      "EMAIL_UNAVAILABLE",
      "Configuracao de email invalida."
    );
  }

  if (
    provider !== "mock" &&
    provider !== "resend"
  ) {

    throw new EmailError(
      "EMAIL_UNAVAILABLE",
      "Provedor de email invalido."
    );
  }

  if (provider === "mock") {

    if (liveEnabled !== "false") {

      throw new EmailError(
        "EMAIL_UNAVAILABLE",
        "Configuracao de email inconsistente."
      );
    }

    return {
      provider: "mock",
      simulated: true,
    };
  }

  // Nao permite selecionar Resend enquanto
  // o envio real estiver bloqueado no codigo.

  if (
    !RESEND_DELIVERY_ENABLED ||
    liveEnabled !== "true"
  ) {

    throw new EmailError(
      "EMAIL_UNAVAILABLE",
      "Envio real de email desativado."
    );
  }

  try {

    assertResendEnvironment();

    // Valida credenciais sem retornar
    // informacoes sensiveis ao chamador.

    getResendCredentials();

  } catch {

    throw new EmailError(
      "EMAIL_UNAVAILABLE",
      "Provedor de email indisponivel."
    );
  }

  return {
    provider: "resend",
    simulated: false,
  };
}