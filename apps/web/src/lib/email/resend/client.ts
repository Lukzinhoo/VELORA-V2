import "server-only";

import {
  RESEND_CONFIG,
} from "./config";

import {
  ResendError,
} from "./errors";

import type {
  ResendFetch,
  ResendSendPayload,
  ResendSendResponse,
} from "./types";

function mapProviderError(
  status: number
): ResendError {

  if (status === 401 || status === 403) {

    return new ResendError(
      "RESEND_UNAUTHORIZED",
      "Provedor de email nao autorizado.",
      status
    );
  }

  if (status === 429) {

    return new ResendError(
      "RESEND_RATE_LIMITED",
      "Limite do provedor atingido.",
      status
    );
  }

  if (status >= 400 && status < 500) {

    return new ResendError(
      "RESEND_INVALID_REQUEST",
      "Provedor rejeitou a solicitacao.",
      status
    );
  }

  return new ResendError(
    "RESEND_PROVIDER_UNAVAILABLE",
    "Provedor temporariamente indisponivel.",
    status
  );
}

async function readLimitedResponse(
  response: Response
): Promise<unknown> {

  const contentType =
    response.headers.get("content-type") ?? "";

  if (
    contentType
      .split(";")[0]
      .trim()
      .toLowerCase() !== "application/json"
  ) {

    throw new ResendError(
      "RESEND_INVALID_RESPONSE",
      "Formato de resposta invalido."
    );
  }

  const declaredLength =
    response.headers.get("content-length");

  if (
    declaredLength !== null &&
    Number(declaredLength) >
      RESEND_CONFIG.maxResponseBytes
  ) {

    throw new ResendError(
      "RESEND_INVALID_RESPONSE",
      "Resposta acima do limite permitido."
    );
  }

  if (!response.body) {

    throw new ResendError(
      "RESEND_INVALID_RESPONSE",
      "Resposta do provedor ausente."
    );
  }

  const reader = response.body.getReader();

  const decoder = new TextDecoder(
    "utf-8",
    { fatal: true }
  );

  let total = 0;
  let content = "";

  try {

    while (true) {

      const { done, value } =
        await reader.read();

      if (done) {
        break;
      }

      total += value.byteLength;

      if (
        total > RESEND_CONFIG.maxResponseBytes
      ) {

        throw new ResendError(
          "RESEND_INVALID_RESPONSE",
          "Resposta acima do limite permitido."
        );
      }

      content += decoder.decode(
        value,
        { stream: true }
      );
    }

    content += decoder.decode();

    return JSON.parse(content);

  } catch (error) {

    if (error instanceof ResendError) {
      throw error;
    }

    throw new ResendError(
      "RESEND_INVALID_RESPONSE",
      "Resposta do provedor invalida."
    );

  } finally {

    void reader.cancel().catch(() => {});

    reader.releaseLock();
  }
}

function validateResponse(
  value: unknown
): ResendSendResponse {

  if (
    typeof value !== "object" ||
    value === null ||
    !("id" in value) ||
    typeof value.id !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
      .test(value.id)
  ) {

    throw new ResendError(
      "RESEND_INVALID_RESPONSE",
      "Identificador do provedor invalido."
    );
  }

  return {
    id: value.id,
  };
}

// O cliente exige um transporte HTTP explicito.
// Isso permite testes sem chamadas externas.

export class ResendClient {

  constructor(
    private readonly fetcher: ResendFetch
  ) {}

  async send(
    payload: ResendSendPayload,
    apiKey: string
  ): Promise<ResendSendResponse> {

    const controller = new AbortController();

    let timedOut = false;

    let timer:
      ReturnType<typeof setTimeout> | undefined;

    const execute = async () => {

      const response = await this.fetcher(
        RESEND_CONFIG.endpoint,
        {
          method: "POST",

          headers: {
            Authorization: `Bearer ${apiKey}`,

            "Content-Type": "application/json",

            Accept: "application/json",
          },

          body: JSON.stringify(payload),

          signal: controller.signal,

          redirect: "error",

          cache: "no-store",
        }
      );

      if (!response.ok) {

        if (response.body) {

          void response.body
            .cancel()
            .catch(() => {});
        }

        throw mapProviderError(
          response.status
        );
      }

      const content =
        await readLimitedResponse(response);

      return validateResponse(content);
    };

    try {

      const deadline = new Promise<never>(
        (_, reject) => {

          timer = setTimeout(() => {

            timedOut = true;

            controller.abort();

            reject(
              new ResendError(
                "RESEND_TIMEOUT",
                "Tempo de envio excedido."
              )
            );

          }, RESEND_CONFIG.timeoutMs);
        }
      );

      return await Promise.race([
        execute(),
        deadline,
      ]);

    } catch (error) {

      if (timedOut) {

        throw new ResendError(
          "RESEND_TIMEOUT",
          "Tempo de envio excedido."
        );
      }

      if (error instanceof ResendError) {
        throw error;
      }

      // Nao registra chave API, destinatario,
      // corpo da mensagem ou resposta externa.

      throw new ResendError(
        "RESEND_NETWORK_ERROR",
        "Falha na comunicacao com o provedor."
      );

    } finally {

      if (timer !== undefined) {
        clearTimeout(timer);
      }

      controller.abort();
    }
  }
}