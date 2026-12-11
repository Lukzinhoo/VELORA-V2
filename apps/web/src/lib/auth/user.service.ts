import "server-only";

import { getPrisma } from "@/lib/database/prisma";

import {
  hashPassword,
  verifyPassword,
} from "@/lib/security/password";

import {
  registerSchema,
  loginSchema,
} from "@/lib/validation/auth";

import { publicUserSelect } from "./select";
import { AuthError } from "./errors";

import type { AuthUser } from "./types";

let dummyHashPromise: Promise<string> | undefined;

function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hashPassword(
    "velora-dummy-password-not-used-by-any-account",
  );

  return dummyHashPromise;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function registerUser(
  input: unknown,
): Promise<AuthUser> {
  const parsed = registerSchema.safeParse(input);

  if (!parsed.success) {
    throw new AuthError(
      "VALIDATION_ERROR",
      "Dados de cadastro invalidos.",
      400,
    );
  }

  const { name, email, password } = parsed.data;

  const prisma = getPrisma();

  const passwordHash = await hashPassword(password);

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          active: true,
          settings: {
            create: {
              language: "pt-BR",
              currency: "BRL",
              timezone: "America/Recife",
              theme: "system",
            },
          },
        },
        select: publicUserSelect,
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "USER_REGISTERED",
          entity: "User",
          entityId: user.id,
        },
      });

      return user;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AuthError(
        "EMAIL_ALREADY_EXISTS",
        "Nao foi possivel realizar o cadastro.",
        409,
      );
    }

    throw error;
  }
}

export async function authenticateUser(
  input: unknown,
): Promise<{
  user: AuthUser;
  verifiedPasswordHash: string;
}> {
  const parsed = loginSchema.safeParse(input);

  if (!parsed.success) {
    throw new AuthError(
      "INVALID_CREDENTIALS",
      "E-mail ou senha invalidos.",
      401,
    );
  }

  const { email, password } = parsed.data;

  const prisma = getPrisma();

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      ...publicUserSelect,
      passwordHash: true,
      active: true,
    },
  });

  const candidateHash =
    user?.passwordHash ?? await getDummyHash();

  const passwordValid = await verifyPassword(
    password,
    candidateHash,
  );

  if (
    !user ||
    !user.active ||
    !user.passwordHash ||
    !passwordValid
  ) {
    throw new AuthError(
      "INVALID_CREDENTIALS",
      "E-mail ou senha invalidos.",
      401,
    );
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      emailVerified: user.emailVerified,
    },
    verifiedPasswordHash: user.passwordHash,
  };
}

export async function findActiveUserById(
  userId: string,
): Promise<AuthUser | null> {
  const prisma = getPrisma();

  return prisma.user.findFirst({
    where: {
      id: userId,
      active: true,
    },
    select: publicUserSelect,
  });
}