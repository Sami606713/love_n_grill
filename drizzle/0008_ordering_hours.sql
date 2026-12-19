ALTER TABLE "settings" ADD COLUMN "paused_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "opening_hours" jsonb;