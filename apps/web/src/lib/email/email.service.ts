import "server-only";

import {
  assertEmailEnvironment,
} from "./config";

import {
  EmailError,
} from "./errors";

import {
  validateEmailMessage,
} from "./security";

import {
  createEmailTransport,
} from "./transport.factory";

import type {
  EmailMessage,
  EmailDeliveryResult,
} from "./types";

export async function sendEmail(
  message: EmailMessage
): Promise<EmailDeliveryResult> {

  assertEmailEnvironment();

  const validated =
    validateEmailMessage(message);

  const {
    config,
    transport,
  } = createEmailTransport();

  try {

    const result =
      await transport.send(validated);

    if (
      result.accepted !== true ||
      result.provider !== config.provider ||
      result.simulated !== config.simulated ||
      typeof result.id !== "string" ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
        .test(result.id)
    ) {

      throw new EmailError(
        "EMAIL_DELIVERY_FAILED",
        "Resposta do transporte invalida."
      );
    }

    // Retorna apenas campos explicitamente
    // autorizados pelo contrato de entrega.

    return {
      id: result.id,
      provider: result.provider,
      accepted: true,
      simulated: result.simulated,
    };

  } catch {

    // Nunca retorna a resposta bruta
    // do provedor, credenciais ou tokens.

    // Nao realiza fallback automatico.
    // Uma falha real nao pode ser apresentada
    // como uma entrega simulada bem-sucedida.

    throw new EmailError(
      "EMAIL_DELIVERY_FAILED",
      "Nao foi possivel processar o email."
    );
  }
}