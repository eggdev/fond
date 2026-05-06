import { and, eq, isNull } from "drizzle-orm";

import type { DatabaseClient } from "@repo/database/client";
import type { PantryItemPersistenceRow } from "@repo/database/queries/create-pantry-item";
import { pantryItemEvents, pantryItems } from "@repo/database/schema";

export interface RemovePantryItemByNameInput {
  readonly householdId: string;
  readonly normalizedName: string;
  readonly source: string;
  readonly eventTime: Date;
  readonly correlationId: string;
  readonly interactionId?: string | null;
}

export interface RemovedPantryItemRow extends PantryItemPersistenceRow {
  readonly removedAt: Date;
  readonly removedSource: string;
  readonly removedCorrelationId: string;
  readonly removedInteractionId: string | null;
}

export type RemovePantryItemByNameResult =
  | {
      readonly removed: true;
      readonly item: RemovedPantryItemRow;
    }
  | {
      readonly removed: false;
      readonly item: null;
    };

const removedPantryItemReturning = {
  id: pantryItems.id,
  householdId: pantryItems.householdId,
  name: pantryItems.name,
  normalizedName: pantryItems.normalizedName,
  category: pantryItems.category,
  quantityEstimate: pantryItems.quantityEstimate,
  confidence: pantryItems.confidence,
  source: pantryItems.source,
  eventTime: pantryItems.eventTime,
  insertedAt: pantryItems.insertedAt,
  correlationId: pantryItems.correlationId,
  interactionId: pantryItems.interactionId,
  removedAt: pantryItems.removedAt,
  removedSource: pantryItems.removedSource,
  removedCorrelationId: pantryItems.removedCorrelationId,
  removedInteractionId: pantryItems.removedInteractionId,
};

const assertRemovedRow = (row: PantryItemPersistenceRow): RemovedPantryItemRow => {
  if (!row.removedAt || !row.removedSource || !row.removedCorrelationId) {
    throw new Error("Pantry item removal did not return removal provenance.");
  }

  return {
    ...row,
    removedAt: row.removedAt,
    removedSource: row.removedSource,
    removedCorrelationId: row.removedCorrelationId,
    removedInteractionId: row.removedInteractionId,
  };
};

export async function removePantryItemByName(
  db: DatabaseClient["db"],
  input: RemovePantryItemByNameInput,
): Promise<RemovePantryItemByNameResult> {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(pantryItems)
      .set({
        removedAt: input.eventTime,
        removedSource: input.source,
        removedCorrelationId: input.correlationId,
        removedInteractionId: input.interactionId ?? null,
      })
      .where(
        and(
          eq(pantryItems.householdId, input.householdId),
          eq(pantryItems.normalizedName, input.normalizedName),
          isNull(pantryItems.removedAt),
        ),
      )
      .returning(removedPantryItemReturning);

    if (!updated) {
      return { removed: false, item: null };
    }

    const item = assertRemovedRow(updated);

    await tx.insert(pantryItemEvents).values({
      householdId: item.householdId,
      itemId: item.id,
      eventType: "pantry.item.removed",
      name: item.name,
      normalizedName: item.normalizedName,
      category: item.category,
      quantityEstimate: item.quantityEstimate,
      confidence: item.confidence,
      source: input.source,
      eventTime: input.eventTime,
      correlationId: input.correlationId,
      interactionId: input.interactionId ?? null,
    });

    return { removed: true, item };
  });
}
