import "server-only";

import { getPrisma } from "@/lib/database/prisma";

export type AuditAction =
  | "USER_REGISTERED"
  | "USER_LOGIN"
  | "USER_LOGOUT"
  | "SESSION_REVOKED"
  | "ALL_SESSIONS_REVOKED"
  | "PASSWORD_CHANGED"
  | "PASSWORD_RESET";

interface AuditInput {
  userId?: string;
  action: AuditAction;
  entity?: string;
  entityId?: string;
}

export async function createAuditLog(
  input: AuditInput,
): Promise<void> {
  const prisma = getPrisma();

  await prisma.auditLog.create({
    data: {
      userId: input.userId ?? null,
      action: input.action,
      entity: input.entity ?? null,
      entityId: input.entityId ?? null,
    },
  });
}