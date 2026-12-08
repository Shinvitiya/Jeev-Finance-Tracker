ALTER TABLE "merchant_aliases" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
-- Improved tidy rules: check the whole history again once.
UPDATE "user_settings" SET "merchants_tidied_rev" = 0, "merchants_tidied_at" = NULL;