import "server-only";

import { getPrisma } from "@/lib/database/prisma";

import {
  generateSecureToken,
  hashToken,
  createSessionExpiration,
} from "@/lib/security/token";

import { publicUserSelect } from "./select";
import { AuthError } from "./errors";

import type {
  CreatedSession,
  AuthenticatedSession,
} from "./types";

function isValidToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

export async function createSession(
  userId: string,
  verifiedPasswordHash: string,
): Promise<CreatedSession> {
  const prisma = getPrisma();

  const token = generateSecureToken();
  const tokenHash = hashToken(token);
  const expiresAt = createSessionExpiration();

  const session = await prisma.$transaction(async (tx) => {
    // Serializa a criacao da sessao com alteracoes de senha.
    const users = await tx.$queryRaw<
      Array<{
        active: boolean;
        passwordHash: string | null;
      }>
    >`
      SELECT "active", "passwordHash"
      FROM public."users"
      WHERE "id" = ${userId}::uuid
      FOR UPDATE
    `;

    const user = users[0];

    if (
      !user?.active ||
      !user.passwordHash ||
      user.passwordHash !== verifiedPasswordHash
    ) {
      throw new AuthError(
        "INVALID_CREDENTIALS",
        "E-mail ou senha invalidos.",
        401,
      );
    }

    const created = await tx.session.create({
      data: {
        userId,
        tokenHash,
        expiresAt,
      },
      select: {
        id: true,
        expiresAt: true,
      },
    });

    await tx.auditLog.create({
      data: {
        userId,
        action: "USER_LOGIN",
        entity: "Session",
        entityId: created.id,
      },
    });

    return created;
  });

  return {
    id: session.id,
    token,
    expiresAt: session.expiresAt,
  };
}

export async function validateSession(
  token: string,
): Promise<AuthenticatedSession | null> {
  if (!isValidToken(token)) {
    return null;
  }

  const prisma = getPrisma();

  return prisma.session.findFirst({
    where: {
      tokenHash: hashToken(token),
      revokedAt: null,
      expiresAt: {
        gt: new Date(),
      },
      user: {
        active: true,
      },
    },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      user: {
        select: publicUserSelect,
      },
    },
  });
}

export async function requireSession(
  token: string,
): Promise<AuthenticatedSession> {
  const session = await validateSession(token);

  if (!session) {
    throw new AuthError(
      "INVALID_SESSION",
      "Sessao invalida ou expirada.",
      401,
    );
  }

  return session;
}

export async function revokeSession(
  token: string,
): Promise<boolean> {
  if (!isValidToken(token)) {
    return false;
  }

  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    const session = await tx.session.findUnique({
      where: {
        tokenHash: hashToken(token),
      },
      select: {
        id: true,
        userId: true,
      },
    });

    if (!session) {
      return false;
    }

    const result = await tx.session.updateMany({
      where: {
        id: session.id,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    if (result.count > 0) {
      await tx.auditLog.create({
        data: {
          userId: session.userId,
          action: "USER_LOGOUT",
          entity: "Session",
          entityId: session.id,
        },
      });
    }

    return result.count > 0;
  });
}

export async function revokeAllUserSessions(
  userId: string,
): Promise<number> {
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    const result = await tx.session.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        userId,
        action: "ALL_SESSIONS_REVOKED",
        entity: "Session",
      },
    });

    return result.count;
  });
}