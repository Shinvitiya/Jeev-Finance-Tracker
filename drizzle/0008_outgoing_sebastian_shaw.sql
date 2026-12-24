CREATE TABLE "cost_templates" (
	"user_id" text NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
	"currency" text DEFAULT 'LKR' NOT NULL,
	"account_id" text,
	"items_json" text DEFAULT '[]' NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"rev" bigint DEFAULT nextval('sync_rev') NOT NULL,
	CONSTRAINT "cost_templates_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE INDEX "cost_templates_user_rev" ON "cost_templates" USING btree ("user_id","rev");