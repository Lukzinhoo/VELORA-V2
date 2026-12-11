import "server-only";

import {
  randomInt,
} from "node:crypto";

import {
  performance,
} from "node:perf_hooks";

import {
  requestPasswordReset,
  invalidatePasswordReset,
} from "./password-reset.service";

import {
  sendPasswordResetEmail,
} from "@/lib/email";

import {
  getEmailProviderConfig,
} from "@/lib/email/provider";

import {
  isAuthEnvironmentAllowed,
} from "@/lib/security/auth-guard";

import {
  AuthError,
} from "./errors";

export const RECOVERY_RESPONSE_MESSAGE =
  "Se existir uma conta elegivel, as instrucoes de recuperacao serao processadas.";

const MIN_RESPONSE_MS = 800;
const RESPONSE_JITTER_MS = 200;

function wait(milliseconds: number):
  Promise<void> {

  return new Promise((resolve) => {

    setTimeout(resolve, milliseconds);
  });
}

async function equalizeResponseTime(
  startedAt: number
): Promise<void> {

  const target =
    MIN_RESPONSE_MS +
    randomInt(0, RESPONSE_JITTER_MS + 1);

  const elapsed =
    performance.now() - startedAt;

  const remaining =
    Math.max(0, target - elapsed);

  if (remaining > 0) {

    await wait(remaining);
  }
}

export async function processPasswordRecovery(
  email: string
): Promise<void> {

  if (!isAuthEnvironmentAllowed()) {

    throw new AuthError(
      "AUTH_UNAVAILABLE",
      "Autenticacao temporariamente indisponivel.",
      503
    );
  }

  const startedAt = performance.now();

  try {

    // Valida o provedor antes de criar tokens.
    // Nenhum token deve ser criado quando
    // a configuracao de email estiver invalida.

    try {

      getEmailProviderConfig();

    } catch {

      throw new AuthError(
        "AUTH_UNAVAILABLE",
        "Autenticacao temporariamente indisponivel.",
        503
      );
    }

    const delivery =
      await requestPasswordReset({
        email,
      });

    // Contas inexistentes, inativas ou sem
    // email verificado recebem a mesma
    // resposta publica.

    if (!delivery) {

      return;
    }

    try {

      const result =
        await sendPasswordResetEmail({
          email: delivery.email,
          token: delivery.token,
          expiresAt: delivery.expiresAt,
        });

      if (!result.accepted) {

        throw new Error(
          "EMAIL_NOT_ACCEPTED"
        );
      }

    } catch {

      // Invalida exclusivamente o token
      // relacionado a esta tentativa.

      try {

        await invalidatePasswordReset(
          delivery.resetId
        );

      } catch {

        // Nao registrar token, email,
        // identificador ou erro bruto.

        console.error(
          "[VELORA_RECOVERY] Falha na invalidacao."
        );
      }

      // Nao expor falhas de entrega ao
      // solicitante, pois isso poderia
      // revelar a existencia da conta.

      console.error(
        "[VELORA_RECOVERY] Falha no processamento do email."
      );
    }

  } finally {

    // Reduz diferencas simples de tempo
    // entre contas existentes e inexistentes.
    // Nao garante tempos identicos.

    await equalizeResponseTime(
      startedAt
    );
  }
}