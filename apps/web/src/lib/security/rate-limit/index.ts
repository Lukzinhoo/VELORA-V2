import "server-only";

export {
  RATE_LIMIT_CONFIG,
  type RateLimitPolicy,
} from "./config";

export {
  consumeRateLimit,
  cleanupExpiredRateLimits,
} from "./rate-limit.service";

export type {
  RateLimitResult,
} from "./types";