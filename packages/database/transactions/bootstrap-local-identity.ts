import { isNotNull } from "drizzle-orm";

import type { DatabaseClient } from "@repo/database/client";
import { households, householdMemberships, localSessions, users } from "@repo/database/schema";

// ---------------------------------------------------------------------------
// Input / Output
// ---------------------------------------------------------------------------

export interface BootstrapLocalIdentityInput {
  readonly householdName: string;
  readonly displayName: string;
  readonly email?: string;
  readonly sessionLabel?: string;
}

export interface BootstrapLocalIdentityResult {
  readonly householdId: string;
  readonly userId: string;
  readonly membershipId: string;
  readonly sessionId: string;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export function validateBootstrapInput(input: BootstrapLocalIdentityInput): ReadonlyArray<string> {
  const errors: Array<string> = [];

  if (input.householdName.trim().length === 0) {
    errors.push("Household name must not be empty.");
  }

  if (input.displayName.trim().length === 0) {
    errors.push("Display name must not be empty.");
  }

  if (input.email !== undefined && input.email.trim().length === 0) {
    errors.push("Email, when provided, must not be empty.");
  }

  return errors;
}

// ---------------------------------------------------------------------------
// Transaction
// ---------------------------------------------------------------------------

/**
 * Create a household, user, membership, and active local session in a single
 * Postgres transaction.
 *
 * This is the CLI bootstrap path for local development. It always creates new
 * rows — it does not attempt to identify existing users (the schema has no
 * enforced unique identifier for local users).
 *
 * Any previously active local sessions are deactivated before the new session
 * is created so that exactly one session is active at a time.
 *
 * **Integration test gap**: Transaction atomicity (rollback on constraint
 * violation), deactivation of prior sessions, and round-trip verification
 * through `findActiveLocalSession` should be validated against real Postgres.
 * No integration DB harness exists yet — see `docs/development/database.md`.
 */
export async function bootstrapLocalIdentity(
  db: DatabaseClient["db"],
  input: BootstrapLocalIdentityInput,
): Promise<BootstrapLocalIdentityResult> {
  const validationErrors = validateBootstrapInput(input);
  if (validationErrors.length > 0) {
    throw new Error(`Invalid input: ${validationErrors.join(" ")}`);
  }

  return db.transaction(async (tx) => {
    // 1. Create household
    const [household] = await tx
      .insert(households)
      .values({ name: input.householdName.trim() })
      .returning({ id: households.id });

    if (!household) {
      throw new Error("Failed to create household.");
    }

    // 2. Create user
    const userValues: { displayName: string; email?: string } = {
      displayName: input.displayName.trim(),
    };
    if (input.email !== undefined) {
      userValues.email = input.email.trim();
    }

    const [user] = await tx.insert(users).values(userValues).returning({ id: users.id });

    if (!user) {
      throw new Error("Failed to create user.");
    }

    // 3. Create membership (owner role for bootstrap)
    const [membership] = await tx
      .insert(householdMemberships)
      .values({
        householdId: household.id,
        userId: user.id,
        role: "owner",
      })
      .returning({ id: householdMemberships.id });

    if (!membership) {
      throw new Error("Failed to create household membership.");
    }

    // 4. Deactivate any previously active sessions
    await tx.update(localSessions).set({ active: null }).where(isNotNull(localSessions.active));

    // 5. Create active local session
    const [session] = await tx
      .insert(localSessions)
      .values({
        householdId: household.id,
        userId: user.id,
        label: input.sessionLabel?.trim() ?? null,
        active: new Date(),
      })
      .returning({ id: localSessions.id });

    if (!session) {
      throw new Error("Failed to create local session.");
    }

    return {
      householdId: household.id,
      userId: user.id,
      membershipId: membership.id,
      sessionId: session.id,
    };
  });
}
