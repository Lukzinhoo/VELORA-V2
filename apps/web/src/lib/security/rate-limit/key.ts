import "server-only";

import { createHmac } from "node:crypto";

function getRateLimitSecret(): Buffer {
  const secret = process.env.RATE_LIMIT_SECRET;

  if (!secret || !/^[a-fA-F0-9]{64}$/.test(secret)) {
    throw new Error(
      "RATE_LIMIT_SECRET invalida ou ausente."
    );
  }

  return Buffer.from(secret, "hex");
}

export function createRateLimitKey(
  scope: string,
  identifier: string
): string {
  if (!scope || scope.length > 50) {
    throw new Error("Escopo de rate limiting invalido.");
  }

  if (
    !identifier ||
    identifier.length > 512 ||
    identifier !== identifier.trim()
  ) {
    throw new Error("Identificador invalido.");
  }

  return createHmac(
    "sha256",
    getRateLimitSecret()
  )
    .update(
      JSON.stringify([
        "velora-rate-limit-v1",
        scope,
        identifier,
      ]),
      "utf8"
    )
    .digest("hex");
}