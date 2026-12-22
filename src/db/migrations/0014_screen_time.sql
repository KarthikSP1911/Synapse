-- Screen time: active time per session and local clock hour, counted on the user's device and uploaded.
--
-- One row per (session, hour). A row only grows while its session runs, so the device may send it several times:
-- the upsert keeps the larger `active_ms`. `hour_start` is when the device's local clock hour began (stored as UTC like
-- every other timestamp here), so days and hours of the day are the player's own.
-- Idempotent like 0001-0013: `npm run db:migrate` applies it in one transaction and a second run is a no-op.

CREATE TABLE IF NOT EXISTS "screen_time" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"client_id" varchar(64) NOT NULL,
	"activity" varchar(32) NOT NULL,
	"hour_start" timestamp NOT NULL,
	"active_ms" integer NOT NULL,
	"started_at" timestamp NOT NULL,
	"ended_at" timestamp NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "screen_time_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
	CONSTRAINT "screen_time_active_ms_check" CHECK ("active_ms" > 0 AND "active_ms" <= 3600000)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "screen_time_user_client_hour_idx" ON "screen_time" ("user_id", "client_id", "hour_start");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "screen_time_user_hour_idx" ON "screen_time" ("user_id", "hour_start");
