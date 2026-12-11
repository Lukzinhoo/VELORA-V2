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
  resetPasswordSchema,
} from "@/lib/validation/auth";

import {
  hashToken,
} from "@/lib/security/token";

import {
  resetPassword,
} from "@/lib/auth/password-reset.service";

export async function POST(
  request: Request
) {

  try {

    // 1. Protecao CSRF.

    if (!isAllowedOrigin(request)) {

      return apiError(
        "FORBIDDEN_ORIGIN",
        "Origem nao autorizada.",
        403
      );
    }

    // 2. Bloqueio de producao.

    if (!isAuthEnvironmentAllowed()) {

      return authUnavailableResponse();
    }

    // 3. Limite por IP.

    const ipLimit =
      await enforceIpRateLimit(
        request,
        RATE_LIMIT_CONFIG.passwordResetConfirmIp
      );

    if (ipLimit) {

      return ipLimit;
    }

    // 4. Validacao do corpo.

    const body =
      await readJsonBody(request);

    const parsed =
      resetPasswordSchema.safeParse(body);

    if (!parsed.success) {

      return apiError(
        "VALIDATION_ERROR",
        "Dados de redefinicao invalidos.",
        400
      );
    }

    // 5. Limite por token.
    // O identificador utilizado pelo rate
    // limiter nao contem o token original.

    const tokenIdentifier =
      hashToken(parsed.data.token);

    const tokenLimit =
      await enforceRateLimit(
        RATE_LIMIT_CONFIG.passwordResetConfirmToken,
        tokenIdentifier
      );

    if (tokenLimit) {

      return tokenLimit;
    }

    // 6. Redefinicao transacional.
    // O servico existente valida expiracao,
    // uso unico, conta ativa e email verificado.
    // Tambem revoga todas as sessoes anteriores.

    await resetPassword(
      parsed.data
    );

    // 7. Nenhuma sessao nova e criada.
    // O usuario deve entrar novamente.

    return apiSuccess(
      {
        message:
          "Senha redefinida com sucesso. Entre novamente.",
      },
      200
    );

  } catch (error) {

    return handleApiError(error);
  }
}