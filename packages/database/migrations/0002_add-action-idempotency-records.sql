CREATE TABLE "action_idempotency_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action_name" text NOT NULL,
	"actor_id" text NOT NULL,
	"household_id" uuid NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_fingerprint" text NOT NULL,
	"item_id" uuid,
	"response_body" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "action_idempotency_action_name_not_blank" CHECK (length(trim("action_idempotency_records"."action_name")) > 0),
	CONSTRAINT "action_idempotency_actor_id_not_blank" CHECK (length(trim("action_idempotency_records"."actor_id")) > 0),
	CONSTRAINT "action_idempotency_key_not_blank" CHECK (length(trim("action_idempotency_records"."idempotency_key")) > 0),
	CONSTRAINT "action_idempotency_fingerprint_not_blank" CHECK (length(trim("action_idempotency_records"."request_fingerprint")) > 0)
);
--> statement-breakpoint
ALTER TABLE "action_idempotency_records" ADD CONSTRAINT "action_idempotency_records_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "action_idempotency_records" ADD CONSTRAINT "action_idempotency_records_item_id_pantry_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."pantry_items"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "action_idempotency_scope_key_unique" ON "action_idempotency_records" USING btree ("action_name","actor_id","household_id","idempotency_key");
