import "server-only";

import { hash, verify } from "@node-rs/argon2";
import type { Options } from "@node-rs/argon2";

const OPTIONS: Options = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

export async function hashPassword(
  password: string,
): Promise<string> {
  const result = await hash(password, OPTIONS);

  if (!result.startsWith("$argon2id$")) {
    throw new Error("Algoritmo de senha inesperado.");
  }

  return result;
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  if (!passwordHash.startsWith("$argon2id$")) {
    return false;
  }

  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}