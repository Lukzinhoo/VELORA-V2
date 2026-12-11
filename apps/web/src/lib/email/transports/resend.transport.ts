import "server-only";

import {
  validateEmailMessage,
} from "../security";

import {
  assertResendEnvironment,
  getResendCredentials,
} from "../resend/config";

import {
  ResendClient,
} from "../resend/client";

import {
  ResendError,
} from "../resend/errors";

import type {
  EmailMessage,
  EmailTransport,
  EmailDeliveryResult,
} from "../types";

export class ResendEmailTransport
  implements EmailTransport {

  async send(
    message: EmailMessage
  ): Promise<EmailDeliveryResult> {

    // O bloqueio acontece antes da leitura
    // das credenciais ou da chamada externa.

    assertResendEnvironment();

    const validated =
      validateEmailMessage(message);

    const credentials =
      getResendCredentials();

    // Durante o desenvolvimento, somente
    // um destinatario autorizado sera aceito.

    if (
      validated.to !==
      credentials.allowedRecipient
    ) {

      throw new ResendError(
        "RESEND_RECIPIENT_NOT_ALLOWED",
        "Destinatario nao autorizado."
      );
    }

    const client = new ResendClient(
      (input, init) => fetch(input, init)
    );

    const result = await client.send(
      {
        from: credentials.from,

        to: [validated.to],

        subject: validated.subject,

        html: validated.html,

        text: validated.text,
      },

      credentials.apiKey
    );

    return {
      id: result.id,

      provider: "resend",

      accepted: true,

      simulated: false,
    };
  }
}