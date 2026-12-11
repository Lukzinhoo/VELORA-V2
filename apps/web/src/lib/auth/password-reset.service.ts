import "server-only";

import { getPrisma } from "@/lib/database/prisma";

import {
  generateSecureToken,
  hashToken,
  createPasswordResetExpiration,
} from "@/lib/security/token";

import {
  hashPassword,
} from "@/lib/security/password";

import {
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/lib/validation/auth";

import {
  isAuthEnvironmentAllowed,
} from "@/lib/security/auth-guard";

import { AuthError } from "./errors";

export interface PasswordResetDelivery {
  resetId: string;
  email: string;
  token: string;
  expiresAt: Date;
}

interface LockedUser {
  id: string;
  email: string;
  active: boolean;
  passwordHash: string | null;
  emailVerified: Date | null;
}

function assertEnvironment(): void {
  if (!isAuthEnvironmentAllowed()) {
    throw new AuthError(
      "AUTH_UNAVAILABLE",
      "Autenticacao temporariamente indisponivel.",
      503,
    );
  }
}

function invalidToken(): AuthError {
  return new AuthError(
    "INVALID_RESET_TOKEN",
    "Link invalido ou expirado.",
    400,
  );
}

/**
 * Cria um token destinado exclusivamente
 * ao servico interno de entrega de email.
 *
 * Nunca retornar este objeto em uma API publica.
 */
export async function requestPasswordReset(
  input: unknown,
): Promise<PasswordResetDelivery | null> {
  assertEnvironment();

  const parsed =
    forgotPasswordSchema.safeParse(input);

  if (!parsed.success) {
    throw new AuthError(
      "VALIDATION_ERROR",
      "Informe um e-mail valido.",
      400,
    );
  }

  const { email } = parsed.data;

  const prisma = getPrisma();

  const token = generateSecureToken();
  const tokenHash = hashToken(token);

  return prisma.$transaction(async (tx) => {
    const users = await tx.$queryRaw<LockedUser[]>`
      SELECT
        "id",
        "email",
        "active",
        "passwordHash",
        "emailVerified"
      FROM public."users"
      WHERE "email" = ${email}
      FOR UPDATE
    `;

    const user = users[0];

    // Contas sem email verificado nao podem
    // utilizar recuperacao por email.
    if (
      !user ||
      !user.active ||
      !user.passwordHash ||
      !user.emailVerified
    ) {
      return null;
    }

    const now = new Date();
    const expiresAt =
      createPasswordResetExpiration();

    // Invalida todos os tokens anteriores.
    await tx.passwordReset.updateMany({
      where: {
        userId: user.id,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });

    const reset = await tx.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
      select: {
        id: true,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: "PASSWORD_RESET_REQUESTED",
        entity: "PasswordReset",
        entityId: reset.id,
      },
    });

    return {
      resetId: reset.id,
      email: user.email,
      token,
      expiresAt,
    };
  });
}

/**
 * Invalida um token cuja entrega por email falhou.
 * Nao interfere em solicitacoes posteriores.
 */
export async function invalidatePasswordReset(
  resetId: string,
): Promise<void> {
  assertEnvironment();

  const prisma = getPrisma();

  await prisma.passwordReset.updateMany({
    where: {
      id: resetId,
      usedAt: null,
    },
    data: {
      usedAt: new Date(),
    },
  });
}

/**
 * Redefine a senha em uma unica transacao.
 * Consome o token e revoga todas as sessoes.
 */
export async function resetPassword(
  input: unknown,
): Promise<void> {
  assertEnvironment();

  const parsed =
    resetPasswordSchema.safeParse(input);

  if (!parsed.success) {
    throw new AuthError(
      "VALIDATION_ERROR",
      "Dados de redefinicao invalidos.",
      400,
    );
  }

  const { token, password } = parsed.data;

  const tokenHash = hashToken(token);

  const prisma = getPrisma();

  // Verificacao preliminar antes do Argon2id.
  const candidate =
    await prisma.passwordReset.findUnique({
      where: {
        tokenHash,
      },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        usedAt: true,
      },
    });

  if (
    !candidate ||
    candidate.usedAt ||
    candidate.expiresAt.getTime() <= Date.now()
  ) {
    throw invalidToken();
  }

  // Executado fora da transacao para reduzir
  // o tempo de bloqueio no banco.
  const newPasswordHash =
    await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    // Mesmo bloqueio utilizado na criacao de sessao.
    const users = await tx.$queryRaw<LockedUser[]>`
      SELECT
        "id",
        "email",
        "active",
        "passwordHash",
        "emailVerified"
      FROM public."users"
      WHERE "id" = ${candidate.userId}::uuid
      FOR UPDATE
    `;

    const user = users[0];

    if (
      !user ||
      !user.active ||
      !user.passwordHash ||
      !user.emailVerified
    ) {
      throw invalidToken();
    }

    const now = new Date();

    // Consumo atomico: apenas um pedido pode vencer.
    const consumed =
      await tx.passwordReset.updateMany({
        where: {
          id: candidate.id,
          userId: user.id,
          tokenHash,
          usedAt: null,
          expiresAt: {
            gt: now,
          },
        },
        data: {
          usedAt: now,
        },
      });

    if (consumed.count !== 1) {
      throw invalidToken();
    }

    await tx.user.update({
      where: {
        id: user.id,
      },
      data: {
        passwordHash: newPasswordHash,
      },
    });

    // Invalida outros tokens pendentes.
    await tx.passwordReset.updateMany({
      where: {
        userId: user.id,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });

    // Revoga sessoes Web e Mobile.
    const revoked =
      await tx.session.updateMany({
        where: {
          userId: user.id,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: "PASSWORD_RESET",
        entity: "PasswordReset",
        entityId: candidate.id,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: "ALL_SESSIONS_REVOKED",
        entity: "Session",
        metadata: {
          reason: "PASSWORD_RESET",
          count: revoked.count,
        },
      },
    });
  });
}