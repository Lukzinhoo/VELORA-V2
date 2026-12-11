export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  attempts: number;
  resetAt: Date;
  retryAfterSeconds: number;
}

export interface RateLimitRow {
  attempts: number;
  expiresAt: Date;
  databaseNow: Date;
}