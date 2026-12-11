export type AuthErrorCode =
  | "EMAIL_ALREADY_EXISTS"
  | "INVALID_CREDENTIALS"
  | "INVALID_SESSION"
  | "ACCOUNT_INACTIVE"
  | "VALIDATION_ERROR"
  | "INVALID_RESET_TOKEN"
  | "AUTH_UNAVAILABLE";

export class AuthError extends Error {
  constructor(
    public readonly code: AuthErrorCode,
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "AuthError";
  }
}