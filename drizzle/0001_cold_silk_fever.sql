CREATE TABLE "merchant_aliases" (
	"user_id" text NOT NULL,
	"raw_key" text NOT NULL,
	"clean_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "merchant_aliases_user_id_raw_key_pk" PRIMARY KEY("user_id","raw_key")
);
--> statement-breakpoint
CREATE TABLE "sms_templates" (
	"user_id" text NOT NULL,
	"id" text NOT NULL,
	"bank" text NOT NULL,
	"direction" text NOT NULL,
	"currency" text DEFAULT 'LKR' NOT NULL,
	"pattern" text NOT NULL,
	"sample" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "sms_templates_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"user_id" text PRIMARY KEY NOT NULL,
	"gemini_key_enc" text,
	"gemini_key_hint" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
