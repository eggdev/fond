import { and, desc, eq, isNotNull } from "drizzle-orm";

import type { DatabaseClient } from "@repo/database/client";
import { households, householdMemberships, localSessions, users } from "@repo/database/schema";

// ---------------------------------------------------------------------------
// Result type
// ---------------------------------------------------------------------------

export interface ActiveLocalSessionRow {
  readonly sessionId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly householdId: string;
  readonly householdName: string;
  readonly role: string;
  readonly activeAt: Date;
}

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface FindActiveLocalSessionOptions {
  /** Find a specific session by id instead of the most-recently-active one. */
  readonly sessionId?: string;
  /** Find a session matching this label instead of the most-recently-active one. */
  readonly label?: string;
}

// ---------------------------------------------------------------------------
// Query
// ---------------------------------------------------------------------------

/**
 * Find the active local CLI session.
 *
 * Joins `local_sessions` → `users`, `households`, and `household_memberships`
 * to produce the full row shape needed by `createLocalSessionResolveAuth`.
 *
 * Membership is validated by joining on both `user_id` and `household_id`,
 * ensuring the session's user actually belongs to the session's household.
 *
 * Default behavior: returns the row with the most recent non-null `active_at`.
 * Pass `sessionId` or `label` to narrow to a specific session.
 *
 * **Integration test gap**: This query exercises joins and ordering that
 * should be validated against real Postgres. No integration DB harness exists
 * yet — see `docs/development/database.md` for the testing policy.
 */
export async function findActiveLocalSession(
  db: DatabaseClient["db"],
  options: FindActiveLocalSessionOptions = {},
): Promise<ActiveLocalSessionRow | undefined> {
  const conditions = [isNotNull(localSessions.active)];

  if (options.sessionId !== undefined) {
    conditions.push(eq(localSessions.id, options.sessionId));
  }

  if (options.label !== undefined) {
    conditions.push(eq(localSessions.label, options.label));
  }

  const rows = await db
    .select({
      sessionId: localSessions.id,
      userId: users.id,
      displayName: users.displayName,
      householdId: households.id,
      householdName: households.name,
      role: householdMemberships.role,
      activeAt: localSessions.active,
    })
    .from(localSessions)
    .innerJoin(users, eq(localSessions.userId, users.id))
    .innerJoin(households, eq(localSessions.householdId, households.id))
    .innerJoin(
      householdMemberships,
      and(
        eq(householdMemberships.userId, localSessions.userId),
        eq(householdMemberships.householdId, localSessions.householdId),
      ),
    )
    .where(and(...conditions))
    .orderBy(desc(localSessions.active))
    .limit(1);

  const row = rows[0];
  if (!row || row.activeAt === null) {
    return undefined;
  }

  return {
    sessionId: row.sessionId,
    userId: row.userId,
    displayName: row.displayName,
    householdId: row.householdId,
    householdName: row.householdName,
    role: row.role,
    activeAt: row.activeAt,
  };
}
