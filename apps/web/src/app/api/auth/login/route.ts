import { login } from "@/lib/auth/auth.service";

import {
  setSessionCookie,
} from "@/lib/auth/cookies";

import {
  loginSchema,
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
  enforceRateLimit,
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

    const clientType =
      request.headers.get("x-velora-client")
      ?? "web";

    if (
      clientType !== "web" &&
      clientType !== "mobile"
    ) {
      return apiError(
        "INVALID_CLIENT",
        "Tipo de cliente invalido.",
        400
      );
    }

    if (
      clientType === "mobile" &&
      (
        request.headers.has("origin") ||
        request.headers.has("sec-fetch-site") ||
        request.headers.has("cookie")
      )
    ) {
      return apiError(
        "INVALID_CLIENT",
        "Cliente mobile nao permitido.",
        400
      );
    }

    const ipBlocked = await enforceIpRateLimit(
      request,
      RATE_LIMIT_CONFIG.loginIp
    );

    if (ipBlocked) {
      return ipBlocked;
    }

    const body = await readJsonBody(request);

    const parsed = loginSchema.safeParse(body);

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

    const accountBlocked = await enforceRateLimit(
      RATE_LIMIT_CONFIG.loginAccount,
      parsed.data.email
    );

    if (accountBlocked) {
      return accountBlocked;
    }

    const result = await login(parsed.data);

    const user = {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      avatarUrl: result.user.avatarUrl,
      emailVerified: result.user.emailVerified,
    };

    const expiresAt =
      result.session.expiresAt.toISOString();

    if (clientType === "mobile") {
      return apiSuccess({
        message: "Login realizado com sucesso.",
        user,
        session: {
          token: result.session.token,
          expiresAt,
        },
      });
    }

    await setSessionCookie(
      result.session.token,
      result.session.expiresAt
    );

    return apiSuccess({
      message: "Login realizado com sucesso.",
      user,
      session: {
        expiresAt,
      },
    });

  } catch (error) {
    return handleApiError(error);
  }
}