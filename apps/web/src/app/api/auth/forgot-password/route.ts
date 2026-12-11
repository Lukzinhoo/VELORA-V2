import {
  apiSuccess,
  apiError,
} from "@/lib/api/response";

import {
  readJsonBody,
} from "@/lib/api/request";

import {
  handleApiError,
} from "@/lib/api/error-handler";

import {
  isAllowedOrigin,
} from "@/lib/security/origin";

import {
  isAuthEnvironmentAllowed,
  authUnavailableResponse,
  enforceIpRateLimit,
  enforceRateLimit,
} from "@/lib/security/auth-guard";

import {
  RATE_LIMIT_CONFIG,
} from "@/lib/security/rate-limit";

import {
  forgotPasswordSchema,
} from "@/lib/validation/auth";

import {
  processPasswordRecovery,
  RECOVERY_RESPONSE_MESSAGE,
} from "@/lib/auth/recovery.service";

export async function POST(
  request: Request
) {

  try {

    // 1. Protecao de origem e CSRF.

    if (!isAllowedOrigin(request)) {

      return apiError(
        "FORBIDDEN_ORIGIN",
        "Origem nao autorizada.",
        403
      );
    }

    // 2. Bloqueio fora do ambiente isolado.

    if (!isAuthEnvironmentAllowed()) {

      return authUnavailableResponse();
    }

    // 3. Limite por IP antes da leitura
    // do corpo da requisicao.

    const ipLimit =
      await enforceIpRateLimit(
        request,
        RATE_LIMIT_CONFIG.passwordResetIp
      );

    if (ipLimit) {

      return ipLimit;
    }

    // 4. Validacao do corpo JSON.

    const body =
      await readJsonBody(request);

    const parsed =
      forgotPasswordSchema.safeParse(body);

    if (!parsed.success) {

      return apiError(
        "VALIDATION_ERROR",
        "Informe um e-mail valido.",
        400
      );
    }

    // 5. Limite por conta, aplicado tanto
    // a emails existentes quanto inexistentes.

    const accountLimit =
      await enforceRateLimit(
        RATE_LIMIT_CONFIG.passwordResetAccount,
        parsed.data.email
      );

    if (accountLimit) {

      return accountLimit;
    }

    // 6. Processamento da recuperacao.

    await processPasswordRecovery(
      parsed.data.email
    );

    // 7. Nunca retornar email, token,
    // identificador ou existencia da conta.

    return apiSuccess(
      {
        message: RECOVERY_RESPONSE_MESSAGE,
      },
      200
    );

  } catch (error) {

    return handleApiError(error);
  }
}