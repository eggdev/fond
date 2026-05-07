create unique index if not exists "users_email_unique" on "users" ("email");
--> statement-breakpoint
create table "pantries" (
  "id" uuid primary key default gen_random_uuid() not null,
  "household_id" uuid not null references "households"("id"),
  "name" text not null,
  "normalized_name" text not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  constraint "pantries_name_not_blank" check (length(trim("name")) > 0),
  constraint "pantries_normalized_name_not_blank" check (length(trim("normalized_name")) > 0)
);
--> statement-breakpoint
create unique index "pantries_household_normalized_name_unique" on "pantries" ("household_id", "normalized_name");
--> statement-breakpoint
create table "recipes" (
  "id" uuid primary key default gen_random_uuid() not null,
  "household_id" uuid not null references "households"("id"),
  "created_by_user_id" uuid references "users"("id"),
  "created_by_actor_id" text not null,
  "name" text not null,
  "normalized_name" text not null,
  "description" text,
  "ingredients" jsonb default '[]'::jsonb not null,
  "steps" jsonb default '[]'::jsonb not null,
  "source" text default 'cli' not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  constraint "recipes_name_not_blank" check (length(trim("name")) > 0),
  constraint "recipes_normalized_name_not_blank" check (length(trim("normalized_name")) > 0),
  constraint "recipes_created_by_actor_id_not_blank" check (length(trim("created_by_actor_id")) > 0),
  constraint "recipes_source_not_blank" check (length(trim("source")) > 0)
);
--> statement-breakpoint
create unique index "recipes_household_normalized_name_unique" on "recipes" ("household_id", "normalized_name");
