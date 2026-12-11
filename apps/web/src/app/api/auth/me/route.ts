import { getCurrentSession } from "@/lib/auth/auth.service";
import { getRequestCredentials } from "@/lib/auth/credentials";

import {
  apiSuccess,
  apiError,
} from "@/lib/api/response";

import { handleApiError } from "@/lib/api/error-handler";
import { isAllowedOrigin } from "@/lib/security/origin";

export async function GET(request: Request) {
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

    if (!credentials.token) {
      return apiError(
        "INVALID_SESSION",
        "Sessao invalida ou expirada.",
        401,
      );
    }

    const session = await getCurrentSession(
      credentials.token,
    );

    if (!session) {
      return apiError(
        "INVALID_SESSION",
        "Sessao invalida ou expirada.",
        401,
      );
    }

    return apiSuccess({
      user: {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        avatarUrl: session.user.avatarUrl,
        emailVerified: session.user.emailVerified,
      },
      session: {
        expiresAt: session.expiresAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
