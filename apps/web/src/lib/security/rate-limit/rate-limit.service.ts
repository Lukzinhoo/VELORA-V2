import "server-only";

import { randomUUID } from "node:crypto";

import { getPrisma } from "@/lib/database/prisma";

import {
  RATE_LIMIT_CONFIG,
  type RateLimitPolicy,
} from "./config";

import { createRateLimitKey } from "./key";

import type {
  RateLimitResult,
  RateLimitRow,
} from "./types";

function validatePolicy(
  policy: RateLimitPolicy
): void {
  const registered = Object.values(
    RATE_LIMIT_CONFIG
  ).some(
    (item) =>
      item.scope === policy.scope &&
      item.maxAttempts === policy.maxAttempts &&
      item.windowMs === policy.windowMs
  );

  if (
    !registered ||
    !Number.isSafeInteger(policy.maxAttempts) ||
    policy.maxAttempts < 1 ||
    policy.maxAttempts > 10000 ||
    !Number.isSafeInteger(policy.windowMs) ||
    policy.windowMs < 1000 ||
    policy.windowMs > 86400000
  ) {
    throw new Error(
      "Politica de rate limiting invalida."
    );
  }
}

/**
 * Consome uma tentativa em uma janela fixa.
 *
 * A operacao utiliza um UPSERT atomico para
 * evitar condicoes de corrida entre requisicoes.
 *
 * O contador fica limitado a maxAttempts + 1.
 *
 * Falhas de banco devem impedir a continuacao
 * da operacao protegida.
 */
export async function consumeRateLimit(
  policy: RateLimitPolicy,
  identifier: string
): Promise<RateLimitResult> {
  validatePolicy(policy);

  const keyHash = createRateLimitKey(
    policy.scope,
    identifier
  );

  const id = randomUUID();
  const maxCounter = policy.maxAttempts + 1;

  const prisma = getPrisma();

  const rows = await prisma.$queryRaw<RateLimitRow[]>`
    INSERT INTO public."auth_rate_limits" AS rl (
      "id",
      "scope",
      "keyHash",
      "attempts",
      "windowStart",
      "expiresAt",
      "createdAt",
      "updatedAt"
    )
    VALUES (
      ${id}::uuid,
      ${policy.scope},
      ${keyHash},
      1,
      timezone('UTC', statement_timestamp()),
      timezone('UTC', statement_timestamp())
        + (${policy.windowMs}::bigint
          * INTERVAL '1 millisecond'),
      timezone('UTC', statement_timestamp()),
      timezone('UTC', statement_timestamp())
    )
    ON CONFLICT ("scope", "keyHash")
    DO UPDATE SET
      "attempts" = CASE
        WHEN rl."expiresAt"
          <= timezone('UTC', statement_timestamp())
        THEN 1
        ELSE LEAST(
          rl."attempts"::bigint + 1,
          ${maxCounter}::bigint
        )::integer
      END,
      "windowStart" = CASE
        WHEN rl."expiresAt"
          <= timezone('UTC', statement_timestamp())
        THEN timezone('UTC', statement_timestamp())
        ELSE rl."windowStart"
      END,
      "expiresAt" = CASE
        WHEN rl."expiresAt"
          <= timezone('UTC', statement_timestamp())
        THEN timezone('UTC', statement_timestamp())
          + (${policy.windowMs}::bigint
            * INTERVAL '1 millisecond')
        ELSE rl."expiresAt"
      END,
      "updatedAt" =
        timezone('UTC', statement_timestamp())
    RETURNING
      "attempts",
      "expiresAt",
      timezone('UTC', statement_timestamp())
        AS "databaseNow"
  `;

  const row = rows[0];

  if (
    !row ||
    !Number.isSafeInteger(row.attempts) ||
    row.attempts < 1 ||
    row.attempts > maxCounter
  ) {
    throw new Error(
      "Resultado de rate limiting invalido."
    );
  }

  const resetAt = new Date(row.expiresAt);
  const databaseNow = new Date(row.databaseNow);

  if (
    !Number.isFinite(resetAt.getTime()) ||
    !Number.isFinite(databaseNow.getTime())
  ) {
    throw new Error(
      "Janela de rate limiting invalida."
    );
  }

  const allowed =
    row.attempts <= policy.maxAttempts;

  const remaining = Math.max(
    0,
    policy.maxAttempts - row.attempts
  );

  const retryAfterSeconds = allowed
    ? 0
    : Math.max(
        1,
        Math.ceil(
          (
            resetAt.getTime() -
            databaseNow.getTime()
          ) / 1000
        )
      );

  return {
    allowed,
    limit: policy.maxAttempts,
    remaining,
    attempts: row.attempts,
    resetAt,
    retryAfterSeconds,
  };
}

/**
 * Remove registros expirados em lotes limitados.
 * SKIP LOCKED evita aguardar registros em uso.
 *
 * Esta funcao ainda nao possui agendamento.
 */
export async function cleanupExpiredRateLimits(
  batchSize = 500
): Promise<number> {
  if (
    !Number.isSafeInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > 1000
  ) {
    throw new Error(
      "Tamanho de lote invalido."
    );
  }

  const prisma = getPrisma();

  return prisma.$executeRaw`
    WITH expired AS (
      SELECT "id"
      FROM public."auth_rate_limits"
      WHERE "expiresAt"
        <= timezone('UTC', statement_timestamp())
      ORDER BY "expiresAt", "id"
      LIMIT ${batchSize}::integer
      FOR UPDATE SKIP LOCKED
    )
    DELETE FROM public."auth_rate_limits" AS rl
    USING expired
    WHERE rl."id" = expired."id"
      AND rl."expiresAt"
        <= timezone('UTC', statement_timestamp())
  `;
}