CREATE TABLE "bills" (
	"user_id" text NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency" text DEFAULT 'LKR' NOT NULL,
	"account_id" text,
	"category_id" text,
	"every_n" integer DEFAULT 1 NOT NULL,
	"unit" text NOT NULL,
	"start_date" text NOT NULL,
	"total_payments" integer,
	"paid_count" integer DEFAULT 0 NOT NULL,
	"ended_at" timestamp with time zone,
	"note" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"rev" bigint DEFAULT nextval('sync_rev') NOT NULL,
	CONSTRAINT "bills_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "ious" (
	"user_id" text NOT NULL,
	"id" text NOT NULL,
	"kind" text NOT NULL,
	"person" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency" text DEFAULT 'LKR' NOT NULL,
	"account_id" text,
	"note" text,
	"opened_at" timestamp with time zone NOT NULL,
	"due_date" text,
	"payments_json" text DEFAULT '[]' NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"rev" bigint DEFAULT nextval('sync_rev') NOT NULL,
	CONSTRAINT "ious_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE INDEX "bills_user_rev" ON "bills" USING btree ("user_id","rev");--> statement-breakpoint
CREATE INDEX "ious_user_rev" ON "ious" USING btree ("user_id","rev");