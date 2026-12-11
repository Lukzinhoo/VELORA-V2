import "server-only";

export type ResendErrorCode =
  | "RESEND_DISABLED"
  | "RESEND_INVALID_CONFIG"
  | "RESEND_RECIPIENT_NOT_ALLOWED"
  | "RESEND_UNAUTHORIZED"
  | "RESEND_RATE_LIMITED"
  | "RESEND_INVALID_REQUEST"
  | "RESEND_PROVIDER_UNAVAILABLE"
  | "RESEND_TIMEOUT"
  | "RESEND_INVALID_RESPONSE"
  | "RESEND_NETWORK_ERROR";

export class ResendError extends Error {

  constructor(
    public readonly code: ResendErrorCode,
    message: string,
    public readonly providerStatus?: number
  ) {

    super(message);

    this.name = "ResendError";
  }
}