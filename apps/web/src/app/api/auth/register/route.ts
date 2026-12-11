import { register } from "@/lib/auth/auth.service";

import {
  registerSchema,
} from "@/lib/validation/auth";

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
  RATE_LIMIT_CONFIG,
} from "@/lib/security/rate-limit";

import {
  isAuthEnvironmentAllowed,
  authUnavailableResponse,
  enforceIpRateLimit,
} from "@/lib/security/auth-guard";

export async function POST(request: Request) {
  try {
    if (!isAllowedOrigin(request)) {
      return apiError(
        "FORBIDDEN_ORIGIN",
        "Origem da requisicao nao permitida.",
        403
      );
    }

    if (!isAuthEnvironmentAllowed()) {
      return authUnavailableResponse();
    }

    const ipBlocked = await enforceIpRateLimit(
      request,
      RATE_LIMIT_CONFIG.registerIp
    );

    if (ipBlocked) {
      return ipBlocked;
    }

    const body = await readJsonBody(request);

    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      const fields = parsed.error.issues.map(
        issue => ({
          field: issue.path.join("."),
          message: issue.message,
        })
      );

      return apiError(
        "VALIDATION_ERROR",
        "Verifique os dados informados.",
        400,
        fields
      );
    }

    const user = await register(parsed.data);

    return apiSuccess(
      {
        message: "Conta criada com sucesso.",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          avatarUrl: user.avatarUrl,
          emailVerified: user.emailVerified,
        },
      },
      201
    );

  } catch (error) {
    return handleApiError(error);
  }
}