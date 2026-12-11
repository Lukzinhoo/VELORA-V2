import "server-only";

import {
  registerUser,
  authenticateUser,
} from "./user.service";

import {
  createSession,
  validateSession,
  revokeSession,
} from "./session.service";

import type { AuthResult } from "./types";

export async function register(
  input: unknown,
) {
  return registerUser(input);
}

export async function login(
  input: unknown,
): Promise<AuthResult> {
  const {
    user,
    verifiedPasswordHash,
  } = await authenticateUser(input);

  const session = await createSession(
    user.id,
    verifiedPasswordHash,
  );

  return {
    user,
    session,
  };
}

export async function logout(
  token: string,
): Promise<void> {
  await revokeSession(token);
}

export async function getCurrentSession(
  token: string,
) {
  return validateSession(token);
}