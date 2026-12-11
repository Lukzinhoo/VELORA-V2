import "server-only";

export const AUTH_CONFIG = {
  cookieName: "velora_session",

  sessionDurationMs: 7 * 24 * 60 * 60 * 1000,

  passwordResetDurationMs: 30 * 60 * 1000,

  tokenBytes: 32,

  passwordMinLength: 12,

  passwordMaxLength: 128,

  maxLoginAttempts: 5,

  loginWindowMs: 15 * 60 * 1000,
} as const;