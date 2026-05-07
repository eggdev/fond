import { desc, eq } from "drizzle-orm";

import type { DatabaseClient } from "@repo/database/client";
import { pantries, recipes, users } from "@repo/database/schema";

export interface SetupStatusPersistenceResult {
  readonly user: {
    readonly id: string;
    readonly email: string | null;
    readonly displayName: string;
  } | null;
  readonly pantries: readonly { readonly id: string; readonly name: string }[];
  readonly recipes: readonly { readonly id: string; readonly name: string }[];
}

export async function loadSetupStatus(
  db: DatabaseClient["db"],
  input: { readonly userId: string; readonly householdId: string },
): Promise<SetupStatusPersistenceResult> {
  const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
  const pantryRows = await db
    .select({ id: pantries.id, name: pantries.name })
    .from(pantries)
    .where(eq(pantries.householdId, input.householdId))
    .orderBy(pantries.name);
  const recipeRows = await db
    .select({ id: recipes.id, name: recipes.name })
    .from(recipes)
    .where(eq(recipes.householdId, input.householdId))
    .orderBy(desc(recipes.createdAt))
    .limit(5);

  return {
    user: user ? { id: user.id, email: user.email, displayName: user.displayName } : null,
    pantries: pantryRows,
    recipes: recipeRows,
  };
}
