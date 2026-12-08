CREATE SEQUENCE "public"."sync_rev" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "accounts" (
	"user_id" text NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
	"bank_name" text,
	"type" text NOT NULL,
	"last_four" text,
	"card_last_four" text,
	"bank_account_last_four" text,
	"card_network" text,
	"currency" text DEFAULT 'LKR' NOT NULL,
	"starting_balance_minor" bigint,
	"credit_limit_minor" bigint,
	"last_reported_balance_minor" bigint,
	"balance_as_of" timestamp with time zone,
	"balance_source" text,
	"is_archived" integer DEFAULT 0 NOT NULL,
	"is_default" integer DEFAULT 0 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"rev" bigint DEFAULT nextval('sync_rev') NOT NULL,
	CONSTRAINT "accounts_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "budget_categories" (
	"user_id" text NOT NULL,
	"budget_id" text NOT NULL,
	"category_id" text NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"rev" bigint DEFAULT nextval('sync_rev') NOT NULL,
	CONSTRAINT "budget_categories_user_id_budget_id_category_id_pk" PRIMARY KEY("user_id","budget_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "budgets" (
	"user_id" text NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
	"limit_minor" bigint NOT NULL,
	"currency" text DEFAULT 'LKR' NOT NULL,
	"recurrence" text NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text,
	"is_active" integer DEFAULT 1 NOT NULL,
	"rollover" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"rev" bigint DEFAULT nextval('sync_rev') NOT NULL,
	CONSTRAINT "budgets_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "sms_inbox" (
	"user_id" text NOT NULL,
	"id" text NOT NULL,
	"sender" text,
	"body" text,
	"received_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"transaction_id" text,
	CONSTRAINT "sms_inbox_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "sms_tokens" (
	"user_id" text NOT NULL,
	"id" text NOT NULL,
	"token_hash" text NOT NULL,
	"label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "sms_tokens_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"user_id" text NOT NULL,
	"id" text NOT NULL,
	"account_id" text,
	"amount_minor" bigint NOT NULL,
	"currency" text DEFAULT 'LKR' NOT NULL,
	"direction" text NOT NULL,
	"merchant" text NOT NULL,
	"description" text,
	"category_id" text,
	"occurred_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"fingerprint" text,
	"external_reference" text,
	"review_status" text DEFAULT 'confirmed' NOT NULL,
	"notes" text,
	"tags_json" text DEFAULT '[]' NOT NULL,
	"linked_transfer_id" text,
	"transfer_account_id" text,
	"recurring_id" text,
	"bank_name" text,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"rev" bigint DEFAULT nextval('sync_rev') NOT NULL,
	CONSTRAINT "transactions_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE INDEX "accounts_user_rev" ON "accounts" USING btree ("user_id","rev");--> statement-breakpoint
CREATE INDEX "budget_categories_user_rev" ON "budget_categories" USING btree ("user_id","rev");--> statement-breakpoint
CREATE INDEX "budgets_user_rev" ON "budgets" USING btree ("user_id","rev");--> statement-breakpoint
CREATE UNIQUE INDEX "sms_tokens_hash" ON "sms_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "transactions_user_rev" ON "transactions" USING btree ("user_id","rev");--> statement-breakpoint
CREATE UNIQUE INDEX "transactions_user_fingerprint" ON "transactions" USING btree ("user_id","fingerprint") WHERE "transactions"."fingerprint" is not null and "transactions"."deleted_at" is null;