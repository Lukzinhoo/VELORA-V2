import { logout } from "@/lib/auth/auth.service";
import { clearSessionCookie } from "@/lib/auth/cookies";
import { getRequestCredentials } from "@/lib/auth/credentials";

import {
  apiSuccess,
  apiError,
} from "@/lib/api/response";

import { handleApiError } from "@/lib/api/error-handler";
import { isAllowedOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  try {
    if (!isAllowedOrigin(request)) {
      return apiError(
        "FORBIDDEN_ORIGIN",
        "Origem da requisicao nao permitida.",
        403,
      );
    }

    const credentials =
      await getRequestCredentials(request);

    if (credentials.token) {
      await logout(credentials.token);
    }

    if (credentials.client === "web") {
      await clearSessionCookie();
    }

    return apiSuccess({
      message: "Sessao encerrada com sucesso.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
