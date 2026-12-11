import "server-only";

import { AuthError } from "@/lib/auth/errors";
import { RequestError } from "./request";
import { apiError } from "./response";

export function handleApiError(
  error: unknown,
) {
  if (error instanceof RequestError) {
    return apiError(
      error.code,
      error.message,
      error.status,
    );
  }

  if (error instanceof AuthError) {
    return apiError(
      error.code,
      error.message,
      error.status,
    );
  }

  // Nao registrar senhas, tokens ou dados da requisicao.
  console.error("[VELORA_API] Erro interno.");

  return apiError(
    "INTERNAL_ERROR",
    "Nao foi possivel concluir a operacao.",
    500,
  );
}