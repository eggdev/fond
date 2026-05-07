import { asc, and, eq, isNull } from "drizzle-orm";

import type { DatabaseClient } from "@repo/database/client";
import type { PantryItemPersistenceRow } from "@repo/database/queries/create-pantry-item";
import { pantryItems } from "@repo/database/schema";

export interface ListPantryContentsInput {
  readonly householdId: string;
}

export async function listPantryContents(
  db: DatabaseClient["db"],
  input: ListPantryContentsInput,
): Promise<PantryItemPersistenceRow[]> {
  return db
    .select({
      id: pantryItems.id,
      householdId: pantryItems.householdId,
      name: pantryItems.name,
      normalizedName: pantryItems.normalizedName,
      category: pantryItems.category,
      quantityEstimate: pantryItems.quantityEstimate,
      confidence: pantryItems.confidence,
      source: pantryItems.source,
      eventTime: pantryItems.eventTime,
      estimatedExpirationAt: pantryItems.estimatedExpirationAt,
      insertedAt: pantryItems.insertedAt,
      correlationId: pantryItems.correlationId,
      interactionId: pantryItems.interactionId,
      removedAt: pantryItems.removedAt,
      removedSource: pantryItems.removedSource,
      removedCorrelationId: pantryItems.removedCorrelationId,
      removedInteractionId: pantryItems.removedInteractionId,
    })
    .from(pantryItems)
    .where(and(eq(pantryItems.householdId, input.householdId), isNull(pantryItems.removedAt)))
    .orderBy(asc(pantryItems.normalizedName));
}
