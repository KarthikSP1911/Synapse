-- "Forgot password" links: one row per emailed link, holding only the SHA-256 hash of its token.
-- A link works once (used_at) and only until expires_at. Deleting a user deletes their links.
-- Idempotent like 0001-0012: `npm run db:migrate` applies it in one transaction and a second run is a no-op.

CREATE TABLE IF NOT EXISTS "password_resets" (
  "token_hash" varchar(64) PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "expires_at" timestamp NOT NULL,
  "used_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "password_resets_user_idx" ON "password_resets" ("user_id");
