BEGIN;

CREATE TABLE "auth_rate_limits" (
    "id" UUID NOT NULL,
    "scope" VARCHAR(50) NOT NULL,
    "keyHash" VARCHAR(64) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "auth_rate_limits_pkey"
        PRIMARY KEY ("id"),

    CONSTRAINT "auth_rate_limits_attempts_check"
        CHECK ("attempts" >= 0),

    CONSTRAINT "auth_rate_limits_window_check"
        CHECK ("expiresAt" > "windowStart"),

    CONSTRAINT "auth_rate_limits_key_hash_check"
        CHECK ("keyHash" ~ '^[a-f0-9]{64}$')
);

CREATE UNIQUE INDEX "auth_rate_limits_scope_keyHash_key"
    ON "auth_rate_limits"("scope", "keyHash");

CREATE INDEX "auth_rate_limits_expiresAt_idx"
    ON "auth_rate_limits"("expiresAt");

COMMIT;
