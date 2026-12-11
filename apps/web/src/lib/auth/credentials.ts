import "server-only";

import { getSessionCookie } from "./cookies";
import { AuthError } from "./errors";

export type AuthClient = "web" | "mobile";

export interface RequestCredentials {
  client: AuthClient;
  token: string | null;
}

const SESSION_TOKEN_PATTERN =
  /^[A-Za-z0-9_-]{43}$/;

function invalidSession(): AuthError {
  return new AuthError(
    "INVALID_SESSION",
    "Sessao invalida ou expirada.",
    401,
  );
}

export async function getRequestCredentials(
  request: Request,
): Promise<RequestCredentials> {
  const client =
    request.headers.get("x-velora-client") ?? "web";

  const authorization =
    request.headers.get("authorization");

  if (client !== "web" && client !== "mobile") {
    throw invalidSession();
  }

  if (client === "mobile") {
    if (
      request.headers.has("origin") ||
      request.headers.has("sec-fetch-site") ||
      request.headers.has("cookie")
    ) {
      throw invalidSession();
    }

    if (!authorization) {
      return {
        client: "mobile",
        token: null,
      };
    }

    const match = authorization.match(
      /^Bearer ([A-Za-z0-9_-]{43})$/i,
    );

    if (!match) {
      throw invalidSession();
    }

    return {
      client: "mobile",
      token: match[1],
    };
  }

  // O cliente Web utiliza exclusivamente cookie.
  if (authorization !== null) {
    throw invalidSession();
  }

  const token = await getSessionCookie();

  if (!token) {
    return {
      client: "web",
      token: null,
    };
  }

  if (!SESSION_TOKEN_PATTERN.test(token)) {
    throw invalidSession();
  }

  return {
    client: "web",
    token,
  };
}
