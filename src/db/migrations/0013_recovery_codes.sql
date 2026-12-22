-- Recovery codes: a forgotten password is reset with the account's email and its one-time recovery code, so no email
-- has to be sent. Only the SHA-256 of the code is stored; null until the person creates one.
-- `password_resets` belonged to an emailed-link design that was replaced before use; it is dropped if it was created.
-- Idempotent like 0001-0012: `npm run db:migrate` applies it in one transaction and a second run is a no-op.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "recovery_code_hash" varchar(64);
--> statement-breakpoint
DROP TABLE IF EXISTS "password_resets";
