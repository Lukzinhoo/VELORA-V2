import "server-only";

export type EmailErrorCode =
  | "EMAIL_UNAVAILABLE"
  | "EMAIL_INVALID_RECIPIENT"
  | "EMAIL_INVALID_MESSAGE"
  | "EMAIL_INVALID_LINK"
  | "EMAIL_DELIVERY_FAILED";

export class EmailError extends Error {
  constructor(
    public readonly code: EmailErrorCode,
    message: string
  ) {
    super(message);

    this.name = "EmailError";
  }
}