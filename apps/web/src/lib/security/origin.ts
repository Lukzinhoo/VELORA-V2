import "server-only";

const SAFE_METHODS = new Set([
  "GET",
  "HEAD",
  "OPTIONS",
]);

const VALID_FETCH_SITES = new Set([
  "same-origin",
  "same-site",
  "cross-site",
  "none",
]);

function getTrustedOrigin(): string {
  const configured = process.env.APP_ORIGIN;

  if (
    !configured ||
    configured !== configured.trim()
  ) {
    throw new Error(
      "APP_ORIGIN ausente ou invalida."
    );
  }

  const url = new URL(configured);

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    configured !== url.origin
  ) {
    throw new Error(
      "APP_ORIGIN deve conter uma origem canonica."
    );
  }

  if (
    process.env.NODE_ENV === "production" &&
    url.protocol !== "https:"
  ) {
    throw new Error(
      "HTTPS obrigatorio em producao."
    );
  }

  return url.origin;
}

function matchesOrigin(
  value: string,
  trustedOrigin: string
): boolean {
  if (
    !value ||
    value === "null" ||
    value !== value.trim()
  ) {
    return false;
  }

  try {
    const url = new URL(value);

    return (
      value === url.origin &&
      url.origin === trustedOrigin
    );
  } catch {
    return false;
  }
}

/**
 * Valida a origem de requisicoes Web e Mobile.
 *
 * Requisicoes Web que alteram estado exigem
 * Origin explicita e confiavel.
 *
 * Mobile nao pode utilizar cookies ou apresentar
 * cabecalhos de origem de navegador.
 *
 * A identificacao mobile nao substitui
 * autenticacao por Bearer token.
 */
export function isAllowedOrigin(
  request: Request
): boolean {
  const trustedOrigin = getTrustedOrigin();

  const origin = request.headers.get("origin");

  const fetchSite =
    request.headers.get("sec-fetch-site");

  const client =
    request.headers.get("x-velora-client") ?? "web";

  if (client !== "web" && client !== "mobile") {
    return false;
  }

  if (
    fetchSite !== null &&
    !VALID_FETCH_SITES.has(fetchSite)
  ) {
    return false;
  }

  if (fetchSite === "cross-site") {
    return false;
  }

  if (client === "mobile") {
    if (
      request.headers.has("origin") ||
      request.headers.has("sec-fetch-site") ||
      request.headers.has("cookie")
    ) {
      return false;
    }

    return true;
  }

  if (origin !== null) {
    if (!matchesOrigin(origin, trustedOrigin)) {
      return false;
    }
  }

  if (
    SAFE_METHODS.has(
      request.method.toUpperCase()
    )
  ) {
    return true;
  }

  // Requisicoes Web que alteram estado
  // precisam apresentar uma origem confiavel.

  return (
    origin !== null &&
    matchesOrigin(origin, trustedOrigin)
  );
}