import "server-only";

import { randomUUID } from "node:crypto";

import {
  assertEmailEnvironment,
} from "../config";

import {
  validateEmailMessage,
} from "../security";

import type {
  EmailMessage,
  EmailTransport,
  EmailDeliveryResult,
} from "../types";

export class MockEmailTransport
  implements EmailTransport {

  async send(
    message: EmailMessage
  ): Promise<EmailDeliveryResult> {

    assertEmailEnvironment();

    validateEmailMessage(message);

    // Nao realiza requisicoes externas.
    // Nao grava destinatarios.
    // Nao grava HTML ou texto.
    // Nao registra tokens em logs.

    return {
      id: randomUUID(),
      provider: "mock",
      accepted: true,
      simulated: true,
    };
  }
}