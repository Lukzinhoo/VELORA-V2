import "server-only";

export const RATE_LIMIT_CONFIG = {
  loginAccount: {
    scope: "login:account",
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
  },

  loginIp: {
    scope: "login:ip",
    maxAttempts: 30,
    windowMs: 15 * 60 * 1000,
  },

  registerIp: {
    scope: "register:ip",
    maxAttempts: 5,
    windowMs: 60 * 60 * 1000,
  },

  passwordResetAccount: {
    scope: "password-reset:account",
    maxAttempts: 3,
    windowMs: 60 * 60 * 1000,
  },

  passwordResetIp: {
    scope: "password-reset:ip",
    maxAttempts: 10,
    windowMs: 60 * 60 * 1000,
  },
  passwordResetConfirmIp: {
    scope: "password-reset-confirm:ip",
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
  },

  passwordResetConfirmToken: {
    scope: "password-reset-confirm:token",
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
  },
} as const;

export type RateLimitPolicy =
  (typeof RATE_LIMIT_CONFIG)[keyof typeof RATE_LIMIT_CONFIG];
