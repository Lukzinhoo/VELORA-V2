import "server-only";

const MAX_BODY_BYTES = 16 * 1024;

export class RequestError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "RequestError";
  }
}

export async function readJsonBody(
  request: Request,
): Promise<unknown> {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    throw new RequestError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Envie os dados no formato JSON.",
      415,
    );
  }

  const contentLength =
    request.headers.get("content-length");

  if (
    contentLength !== null &&
    Number(contentLength) > MAX_BODY_BYTES
  ) {
    throw new RequestError(
      "PAYLOAD_TOO_LARGE",
      "Requisicao muito grande.",
      413,
    );
  }

  if (!request.body) {
    throw new RequestError(
      "INVALID_JSON",
      "Corpo da requisicao ausente.",
      400,
    );
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", {
    fatal: true,
  });

  let totalBytes = 0;
  let content = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      totalBytes += value.byteLength;

      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);

        throw new RequestError(
          "PAYLOAD_TOO_LARGE",
          "Requisicao muito grande.",
          413,
        );
      }

      content += decoder.decode(value, {
        stream: true,
      });
    }

    content += decoder.decode();

    return JSON.parse(content) as unknown;
  } catch (error) {
    if (error instanceof RequestError) {
      throw error;
    }

    throw new RequestError(
      "INVALID_JSON",
      "JSON invalido.",
      400,
    );
  } finally {
    reader.releaseLock();
  }
}