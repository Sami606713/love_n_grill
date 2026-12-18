ALTER TYPE "public"."staff_role" ADD VALUE 'admin';--> statement-breakpoint
ALTER TABLE "staff" ALTER COLUMN "pin_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "staff" ADD COLUMN "email" text NOT NULL;--> statement-breakpoint
ALTER TABLE "staff" ADD COLUMN "password_hash" text NOT NULL;--> statement-breakpoint
ALTER TABLE "staff" ADD COLUMN "last_login_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "staff" ADD CONSTRAINT "staff_email_unique" UNIQUE("email");