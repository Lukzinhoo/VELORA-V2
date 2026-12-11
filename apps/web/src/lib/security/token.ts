import "server-only";

import {
  randomBytes,
  createHash,
} from "node:crypto";

import { AUTH_CONFIG } from "@/lib/auth/config";

export function generateSecureToken(): string {
  return randomBytes(
    AUTH_CONFIG.tokenBytes,
  ).toString("base64url");
}

export function hashToken(
  token: string,
): string {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export function createSessionExpiration(): Date {
  return new Date(
    Date.now() + AUTH_CONFIG.sessionDurationMs,
  );
}

export function createPasswordResetExpiration(): Date {
  return new Date(
    Date.now() + AUTH_CONFIG.passwordResetDurationMs,
  );
}