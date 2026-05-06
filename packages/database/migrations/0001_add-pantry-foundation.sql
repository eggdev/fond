-- Reversibility: schema-only pantry foundation with no seed, data backfill, or production data assumptions.
-- Before pantry data exists, revert by dropping these new pantry tables and their indexes.
CREATE TABLE "pantry_item_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"category" text,
	"quantity_estimate" text,
	"confidence" real NOT NULL,
	"source" text NOT NULL,
	"event_time" timestamp with time zone NOT NULL,
	"inserted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"correlation_id" text NOT NULL,
	"interaction_id" text,
	CONSTRAINT "pantry_item_events_confidence_range" CHECK ("pantry_item_events"."confidence" >= 0 and "pantry_item_events"."confidence" <= 1),
	CONSTRAINT "pantry_item_events_name_not_blank" CHECK (length(trim("pantry_item_events"."name")) > 0),
	CONSTRAINT "pantry_item_events_normalized_name_not_blank" CHECK (length(trim("pantry_item_events"."normalized_name")) > 0),
	CONSTRAINT "pantry_item_events_event_type_not_blank" CHECK (length(trim("pantry_item_events"."event_type")) > 0),
	CONSTRAINT "pantry_item_events_source_not_blank" CHECK (length(trim("pantry_item_events"."source")) > 0),
	CONSTRAINT "pantry_item_events_correlation_id_not_blank" CHECK (length(trim("pantry_item_events"."correlation_id")) > 0)
);
--> statement-breakpoint
CREATE TABLE "pantry_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"category" text,
	"quantity_estimate" text,
	"confidence" real NOT NULL,
	"source" text NOT NULL,
	"event_time" timestamp with time zone NOT NULL,
	"inserted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"correlation_id" text NOT NULL,
	"interaction_id" text,
	CONSTRAINT "pantry_items_confidence_range" CHECK ("pantry_items"."confidence" >= 0 and "pantry_items"."confidence" <= 1),
	CONSTRAINT "pantry_items_name_not_blank" CHECK (length(trim("pantry_items"."name")) > 0),
	CONSTRAINT "pantry_items_normalized_name_not_blank" CHECK (length(trim("pantry_items"."normalized_name")) > 0),
	CONSTRAINT "pantry_items_source_not_blank" CHECK (length(trim("pantry_items"."source")) > 0),
	CONSTRAINT "pantry_items_correlation_id_not_blank" CHECK (length(trim("pantry_items"."correlation_id")) > 0)
);
--> statement-breakpoint
ALTER TABLE "pantry_item_events" ADD CONSTRAINT "pantry_item_events_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pantry_item_events" ADD CONSTRAINT "pantry_item_events_item_id_pantry_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."pantry_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pantry_items" ADD CONSTRAINT "pantry_items_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pantry_items_household_normalized_name_unique" ON "pantry_items" USING btree ("household_id","normalized_name");
