import "server-only";

import { apiError } from "@/lib/api/response";

import {
  getClientIpIdentifier,
} from "@/lib/security/client-ip";

import {
  consumeRateLimit,
  type RateLimitPolicy,
  type RateLimitResult,
} from "@/lib/security/rate-limit";

const DEVELOPMENT_HOST =
  "ep-bitter-unit-b6h2tas7.c-2.sa-east-1.aws.neon.tech";

/**
 * Bloqueia autenticacao fora do ambiente
 * isolado durante a fase de desenvolvimento.
 */
export function isAuthEnvironmentAllowed(): boolean {
  if (process.env.NODE_ENV !== "development") {
    return false;
  }

  if (
    process.env.VELORA_AUTH_TEST_MODE !== "true"
  ) {
    return false;
  }

  if (
    process.env.CLIENT_IP_MODE !== "local"
  ) {
    return false;
  }

  const connection = process.env.DATABASE_URL;

  if (!connection) {
    return false;
  }

  try {
    const url = new URL(connection);

    return (
      ["postgres:", "postgresql:"].includes(
        url.protocol
      ) &&
      url.hostname === DEVELOPMENT_HOST &&
      url.pathname === "/neondb" &&
      url.searchParams.get("sslmode") === "require"
    );
  } catch {
    return false;
  }
}

export function authUnavailableResponse() {
  return apiError(
    "AUTH_UNAVAILABLE",
    "Autenticacao temporariamente indisponivel.",
    503
  );
}

function rateLimitedResponse(
  result: RateLimitResult
) {
  const response = apiError(
    "RATE_LIMIT_EXCEEDED",
    "Muitas tentativas. Tente novamente mais tarde.",
    429
  );

  response.headers.set(
    "Retry-After",
    String(
      Math.max(1, result.retryAfterSeconds)
    )
  );

  return response;
}

export async function enforceRateLimit(
  policy: RateLimitPolicy,
  identifier: string
) {
  try {
    const result = await consumeRateLimit(
      policy,
      identifier
    );

    if (!result.allowed) {
      return rateLimitedResponse(result);
    }

    return null;

  } catch {
    console.error(
      "[VELORA_SECURITY] Rate limiting indisponivel."
    );

    return authUnavailableResponse();
  }
}

export async function enforceIpRateLimit(
  request: Request,
  policy: RateLimitPolicy
) {
  try {
    const identifier =
      getClientIpIdentifier(request);

    return await enforceRateLimit(
      policy,
      identifier
    );

  } catch {
    console.error(
      "[VELORA_SECURITY] Identificacao indisponivel."
    );

    return authUnavailableResponse();
  }
}