import { apiSuccess, apiError } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";
import { handleApiError } from "@/lib/api/error-handler";
import { isAllowedOrigin } from "@/lib/security/origin";
import { isAuthEnvironmentAllowed } from "@/lib/security/auth-guard";
import { getRequestCredentials } from "@/lib/auth/credentials";
import { getCurrentSession } from "@/lib/auth/auth.service";

import { workspaceCommand } from "@/lib/workspace/validation";
import {
  getWorkspace,
  executeWorkspace,
  WorkspaceError,
} from "@/lib/workspace/service";

async function authorize(request: Request) {
  if (!isAllowedOrigin(request)) {
    throw new WorkspaceError("Origem nao autorizada.", 403);
  }

  if (!isAuthEnvironmentAllowed()) {
    throw new WorkspaceError("Ambiente indisponivel.", 503);
  }

  const credentials = await getRequestCredentials(request);

  if (!credentials.token) {
    throw new WorkspaceError("Sessao invalida.", 401);
  }

  const session = await getCurrentSession(credentials.token);

  if (!session) {
    throw new WorkspaceError("Sessao invalida.", 401);
  }

  return session.userId;
}

function failure(error: unknown) {
  if (error instanceof WorkspaceError) {
    return apiError("WORKSPACE_ERROR", error.message, error.status);
  }

  if (typeof error === "object" && error !== null && "code" in error) {
    if (error.code === "P2002") {
      return apiError("ALREADY_EXISTS", "Registro ja existente.", 409);
    }

    if (error.code === "P2034") {
      return apiError("CONFLICT", "Operacao concorrente. Tente novamente.", 409);
    }
  }

  return handleApiError(error);
}

export async function GET(request: Request) {
  try {
    const userId = await authorize(request);
    return apiSuccess(await getWorkspace(userId));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const userId = await authorize(request);
    const parsed = workspaceCommand.safeParse(await readJsonBody(request));

    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", "Confira os dados informados.", 400);
    }

    return apiSuccess(await executeWorkspace(userId, parsed.data));
  } catch (error) {
    return failure(error);
  }
}