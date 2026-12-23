-- Profile banner: the colour band behind the picture on the profile page, an id from `BANNER_IDS`.
--
-- Has a default, so existing accounts keep the band they had ("brand").
-- Idempotent like 0001-0014: `npm run db:migrate` applies it in one transaction and a second run is a no-op.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "banner" varchar(16) DEFAULT 'brand' NOT NULL;
