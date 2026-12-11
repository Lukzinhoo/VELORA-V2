import "server-only";

import {
  assertEmailEnvironment,
} from "../config";

import {
  normalizeRecipient,
} from "../security";

import {
  ResendError,
} from "./errors";

export const RESEND_CONFIG = {
  endpoint: "https://api.resend.com/emails",

  timeoutMs: 10000,

  maxResponseBytes: 16 * 1024,

  senderName: "VELORA",
} as const;

// Envio real permanece bloqueado nesta etapa.
// A ativacao exigira uma alteracao explicita
// depois dos testes e da configuracao do provedor.

export const RESEND_DELIVERY_ENABLED = false;

export interface ResendCredentials {
  apiKey: string;
  from: string;
  allowedRecipient: string;
}

export function assertResendEnvironment(): void {

  assertEmailEnvironment();

  if (!RESEND_DELIVERY_ENABLED) {

    throw new ResendError(
      "RESEND_DISABLED",
      "Envio real desativado."
    );
  }

  if (
    process.env.EMAIL_PROVIDER !== "resend" ||
    process.env.RESEND_LIVE_ENABLED !== "true"
  ) {

    throw new ResendError(
      "RESEND_DISABLED",
      "Envio real nao autorizado."
    );
  }
}

export function getResendCredentials():
  ResendCredentials {

  const apiKey = process.env.RESEND_API_KEY;

  if (
    !apiKey ||
    apiKey.length > 256 ||
    !/^re_[A-Za-z0-9_-]+$/.test(apiKey)
  ) {

    throw new ResendError(
      "RESEND_INVALID_CONFIG",
      "Credenciais de email invalidas."
    );
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL;

  const allowedRecipient =
    process.env.RESEND_TEST_RECIPIENT;

  if (!fromEmail || !allowedRecipient) {

    throw new ResendError(
      "RESEND_INVALID_CONFIG",
      "Configuracao de email incompleta."
    );
  }

  try {

    const normalizedFrom =
      normalizeRecipient(fromEmail);

    const normalizedRecipient =
      normalizeRecipient(allowedRecipient);

    return {
      apiKey,

      from:
        `${RESEND_CONFIG.senderName} <${normalizedFrom}>`,

      allowedRecipient:
        normalizedRecipient,
    };

  } catch {

    throw new ResendError(
      "RESEND_INVALID_CONFIG",
      "Configuracao de email invalida."
    );
  }
}