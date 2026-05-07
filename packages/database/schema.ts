import { sql } from "drizzle-orm";
import {
  check,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Households
// ---------------------------------------------------------------------------
// A household is the top-level tenant. Every user-facing record will belong
// to exactly one household.
export const households = pgTable("households", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------
// A user represents a person. Users exist independently of households so
// one person can belong to multiple households via memberships.
//
// `externalId` is a nullable slot for a future auth-provider subject ID.
// It is unique when present so the provider can be looked up in O(1).
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    displayName: text("display_name").notNull(),
    email: text("email"),
    externalId: text("external_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_external_id_unique").on(t.externalId)],
);

// ---------------------------------------------------------------------------
// Household memberships
// ---------------------------------------------------------------------------
// Many-to-many join between users and households. `role` is a plain text
// field so the first consumer can define roles without an enum migration.
export const householdMemberships = pgTable(
  "household_memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    role: text("role").notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("household_memberships_household_user_unique").on(t.householdId, t.userId)],
);

// ---------------------------------------------------------------------------
// Local CLI sessions
// ---------------------------------------------------------------------------
// Stores the locally-selected household + user context for CLI commands.
// This is a development/CLI convenience — not a production auth session.
// Only one row should be "active" at a time per local install; the CLI
// will query for the most-recently-selected active session.
export const localSessions = pgTable("local_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  label: text("label"),
  active: timestamp("active_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Pantries
// ---------------------------------------------------------------------------
// Named household-scoped pantry product state. F23 deliberately does not move
// existing pantry_items onto pantry IDs yet; item flows remain household-scoped.
export const pantries = pgTable(
  "pantries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("pantries_name_not_blank", sql`length(trim(${t.name})) > 0`),
    check("pantries_normalized_name_not_blank", sql`length(trim(${t.normalizedName})) > 0`),
    uniqueIndex("pantries_household_normalized_name_unique").on(t.householdId, t.normalizedName),
  ],
);

// ---------------------------------------------------------------------------
// Recipes
// ---------------------------------------------------------------------------
// Minimal household-scoped structured recipe state for the local/dev food wedge.
export const recipes = pgTable(
  "recipes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    createdByUserId: uuid("created_by_user_id").references(() => users.id),
    createdByActorId: text("created_by_actor_id").notNull(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    description: text("description"),
    ingredients: jsonb("ingredients")
      .$type<readonly string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    steps: jsonb("steps")
      .$type<readonly string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    source: text("source").notNull().default("cli"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("recipes_name_not_blank", sql`length(trim(${t.name})) > 0`),
    check("recipes_normalized_name_not_blank", sql`length(trim(${t.normalizedName})) > 0`),
    check("recipes_created_by_actor_id_not_blank", sql`length(trim(${t.createdByActorId})) > 0`),
    check("recipes_source_not_blank", sql`length(trim(${t.source})) > 0`),
    uniqueIndex("recipes_household_normalized_name_unique").on(t.householdId, t.normalizedName),
  ],
);

// ---------------------------------------------------------------------------
// Pantry items
// ---------------------------------------------------------------------------
// Current household-scoped pantry state for `pantry.contents.list`.
// `normalized_name` is the per-household identity key supplied by the pantry
// domain package, keeping item identity explicit without a global catalog.
export const pantryItems = pgTable(
  "pantry_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    category: text("category"),
    quantityEstimate: text("quantity_estimate"),
    confidence: real("confidence").notNull(),
    source: text("source").notNull(),
    eventTime: timestamp("event_time", { withTimezone: true }).notNull(),
    estimatedExpirationAt: timestamp("estimated_expiration_at", { withTimezone: true }),
    insertedAt: timestamp("inserted_at", { withTimezone: true }).notNull().defaultNow(),
    correlationId: text("correlation_id").notNull(),
    interactionId: text("interaction_id"),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    removedSource: text("removed_source"),
    removedCorrelationId: text("removed_correlation_id"),
    removedInteractionId: text("removed_interaction_id"),
  },
  (t) => [
    check("pantry_items_confidence_range", sql`${t.confidence} >= 0 and ${t.confidence} <= 1`),
    check("pantry_items_name_not_blank", sql`length(trim(${t.name})) > 0`),
    check("pantry_items_normalized_name_not_blank", sql`length(trim(${t.normalizedName})) > 0`),
    check("pantry_items_source_not_blank", sql`length(trim(${t.source})) > 0`),
    check("pantry_items_correlation_id_not_blank", sql`length(trim(${t.correlationId})) > 0`),
    uniqueIndex("pantry_items_household_normalized_name_unique")
      .on(t.householdId, t.normalizedName)
      .where(sql`${t.removedAt} is null`),
  ],
);

// ---------------------------------------------------------------------------
// Action idempotency records
// ---------------------------------------------------------------------------
// Persistent scoped replay records for API/action retries. The scope prevents
// one actor/household/action from replaying another caller's request key.
export const actionIdempotencyRecords = pgTable(
  "action_idempotency_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actionName: text("action_name").notNull(),
    actorId: text("actor_id").notNull(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    idempotencyKey: text("idempotency_key").notNull(),
    requestFingerprint: text("request_fingerprint").notNull(),
    itemId: uuid("item_id").references(() => pantryItems.id),
    responseBody: jsonb("response_body"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("action_idempotency_action_name_not_blank", sql`length(trim(${t.actionName})) > 0`),
    check("action_idempotency_actor_id_not_blank", sql`length(trim(${t.actorId})) > 0`),
    check("action_idempotency_key_not_blank", sql`length(trim(${t.idempotencyKey})) > 0`),
    check(
      "action_idempotency_fingerprint_not_blank",
      sql`length(trim(${t.requestFingerprint})) > 0`,
    ),
    uniqueIndex("action_idempotency_scope_key_unique").on(
      t.actionName,
      t.actorId,
      t.householdId,
      t.idempotencyKey,
    ),
  ],
);

// ---------------------------------------------------------------------------
// Pantry item events
// ---------------------------------------------------------------------------
// Append-only pantry audit truth for `pantry.item.create`. This is domain
// history, not analytics/telemetry.
export const pantryItemEvents = pgTable(
  "pantry_item_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id),
    itemId: uuid("item_id")
      .notNull()
      .references(() => pantryItems.id),
    eventType: text("event_type").notNull(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    category: text("category"),
    quantityEstimate: text("quantity_estimate"),
    confidence: real("confidence").notNull(),
    source: text("source").notNull(),
    eventTime: timestamp("event_time", { withTimezone: true }).notNull(),
    estimatedExpirationAt: timestamp("estimated_expiration_at", { withTimezone: true }),
    insertedAt: timestamp("inserted_at", { withTimezone: true }).notNull().defaultNow(),
    correlationId: text("correlation_id").notNull(),
    interactionId: text("interaction_id"),
  },
  (t) => [
    check(
      "pantry_item_events_confidence_range",
      sql`${t.confidence} >= 0 and ${t.confidence} <= 1`,
    ),
    check("pantry_item_events_name_not_blank", sql`length(trim(${t.name})) > 0`),
    check(
      "pantry_item_events_normalized_name_not_blank",
      sql`length(trim(${t.normalizedName})) > 0`,
    ),
    check("pantry_item_events_event_type_not_blank", sql`length(trim(${t.eventType})) > 0`),
    check("pantry_item_events_source_not_blank", sql`length(trim(${t.source})) > 0`),
    check("pantry_item_events_correlation_id_not_blank", sql`length(trim(${t.correlationId})) > 0`),
  ],
);
