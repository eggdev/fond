import { and, eq } from "drizzle-orm";

import type { DatabaseClient } from "@repo/database/client";
import {
  householdMemberships,
  households,
  localSessions,
  pantries,
  users,
} from "@repo/database/schema";
import { cleanNameText, normalizeNameKey } from "@repo/database/queries/name-normalization";

export interface BootstrapLocalSetupInput {
  readonly userEmail: string;
  readonly userName: string;
  readonly householdName: string;
  readonly pantryName: string;
}

export interface BootstrapLocalSetupResult {
  readonly user: { readonly id: string; readonly email: string; readonly displayName: string };
  readonly household: { readonly id: string; readonly name: string; readonly role: string };
  readonly pantry: { readonly id: string; readonly name: string };
  readonly localSession: { readonly id: string; readonly active: boolean };
}

const requireClean = (value: string, fieldName: string): string => {
  const cleaned = cleanNameText(value);
  if (cleaned.length === 0) throw new Error(`${fieldName} cannot be blank.`);
  return cleaned;
};

export async function bootstrapLocalSetup(
  db: DatabaseClient["db"],
  input: BootstrapLocalSetupInput,
): Promise<BootstrapLocalSetupResult> {
  const userEmail = requireClean(input.userEmail, "userEmail").toLowerCase();
  const userName = requireClean(input.userName, "userName");
  const householdName = requireClean(input.householdName, "householdName");
  const pantryName = requireClean(input.pantryName, "pantryName");
  const pantryNormalizedName = normalizeNameKey(pantryName);

  return db.transaction(async (tx) => {
    const [existingUser] = await tx.select().from(users).where(eq(users.email, userEmail)).limit(1);
    const user =
      existingUser ??
      (await tx.insert(users).values({ email: userEmail, displayName: userName }).returning())[0];
    if (!user) throw new Error("Failed to create local user.");

    if (user.displayName !== userName) {
      await tx
        .update(users)
        .set({ displayName: userName, updatedAt: new Date() })
        .where(eq(users.id, user.id));
    }

    const [existingHousehold] = await tx
      .select()
      .from(households)
      .where(eq(households.name, householdName))
      .limit(1);
    const household =
      existingHousehold ??
      (await tx.insert(households).values({ name: householdName }).returning())[0];
    if (!household) throw new Error("Failed to create household.");

    const [existingMembership] = await tx
      .select()
      .from(householdMemberships)
      .where(
        and(
          eq(householdMemberships.householdId, household.id),
          eq(householdMemberships.userId, user.id),
        ),
      )
      .limit(1);
    const membership =
      existingMembership ??
      (
        await tx
          .insert(householdMemberships)
          .values({ householdId: household.id, userId: user.id, role: "owner" })
          .returning()
      )[0];
    if (!membership) throw new Error("Failed to create household membership.");

    const [existingPantry] = await tx
      .select()
      .from(pantries)
      .where(
        and(
          eq(pantries.householdId, household.id),
          eq(pantries.normalizedName, pantryNormalizedName),
        ),
      )
      .limit(1);
    const pantry =
      existingPantry ??
      (
        await tx
          .insert(pantries)
          .values({
            householdId: household.id,
            name: pantryName,
            normalizedName: pantryNormalizedName,
          })
          .returning()
      )[0];
    if (!pantry) throw new Error("Failed to create pantry.");

    await tx
      .update(localSessions)
      .set({ active: null })
      .where(eq(localSessions.active, localSessions.active));
    const [existingSession] = await tx
      .select()
      .from(localSessions)
      .where(
        and(
          eq(localSessions.householdId, household.id),
          eq(localSessions.userId, user.id),
          eq(localSessions.label, "fond-local-cli"),
        ),
      )
      .limit(1);
    const activeAt = new Date();
    const session = existingSession
      ? (
          await tx
            .update(localSessions)
            .set({ active: activeAt })
            .where(eq(localSessions.id, existingSession.id))
            .returning()
        )[0]
      : (
          await tx
            .insert(localSessions)
            .values({
              householdId: household.id,
              userId: user.id,
              label: "fond-local-cli",
              active: activeAt,
            })
            .returning()
        )[0];
    if (!session) throw new Error("Failed to activate local session.");

    return {
      user: { id: user.id, email: userEmail, displayName: userName },
      household: { id: household.id, name: household.name, role: membership.role },
      pantry: { id: pantry.id, name: pantry.name },
      localSession: { id: session.id, active: session.active !== null },
    };
  });
}
