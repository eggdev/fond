import { pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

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
