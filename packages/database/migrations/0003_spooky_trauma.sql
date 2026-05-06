ALTER TABLE "pantry_items" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pantry_items" ADD COLUMN "removed_source" text;--> statement-breakpoint
ALTER TABLE "pantry_items" ADD COLUMN "removed_correlation_id" text;--> statement-breakpoint
ALTER TABLE "pantry_items" ADD COLUMN "removed_interaction_id" text;