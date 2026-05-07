import { and, eq, isNull } from "drizzle-orm";

import type { DatabaseClient } from "@repo/database/client";
import type { PantryItemPersistenceRow } from "@repo/database/queries/create-pantry-item";
import { actionIdempotencyRecords, pantryItemEvents, pantryItems } from "@repo/database/schema";

export interface RemovePantryItemByNameInput {
  readonly householdId: string;
  readonly normalizedName: string;
  readonly source: string;
  readonly eventTime: Date;
  readonly correlationId: string;
  readonly interactionId?: string | null;
}

export interface RemoveIdempotentPantryItemByNameInput extends RemovePantryItemByNameInput {
  readonly actionName: string;
  readonly actorId: string;
  readonly idempotencyKey: string;
  readonly requestFingerprint: string;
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

export interface IdempotentRemovePantryItemByNameResult {
  readonly result: RemovePantryItemByNameResult;
  readonly replayed: boolean;
}

export class RemoveIdempotencyFingerprintMismatchError extends Error {
  constructor() {
    super("Idempotency key was already used with a different request fingerprint.");
    this.name = "RemoveIdempotencyFingerprintMismatchError";
  }
}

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
  estimatedExpirationAt: pantryItems.estimatedExpirationAt,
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

const removeActivePantryItemByName = async (
  tx: Pick<DatabaseClient["db"], "insert" | "update">,
  input: RemovePantryItemByNameInput,
): Promise<RemovePantryItemByNameResult> => {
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
    estimatedExpirationAt: item.estimatedExpirationAt,
    correlationId: input.correlationId,
    interactionId: input.interactionId ?? null,
  });

  return { removed: true, item };
};

export async function removePantryItemByName(
  db: DatabaseClient["db"],
  input: RemovePantryItemByNameInput,
): Promise<RemovePantryItemByNameResult> {
  return db.transaction((tx) => removeActivePantryItemByName(tx, input));
}

export async function removeIdempotentPantryItemByName(
  db: DatabaseClient["db"],
  input: RemoveIdempotentPantryItemByNameInput,
): Promise<IdempotentRemovePantryItemByNameResult> {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        itemId: actionIdempotencyRecords.itemId,
        requestFingerprint: actionIdempotencyRecords.requestFingerprint,
      })
      .from(actionIdempotencyRecords)
      .where(
        and(
          eq(actionIdempotencyRecords.actionName, input.actionName),
          eq(actionIdempotencyRecords.actorId, input.actorId),
          eq(actionIdempotencyRecords.householdId, input.householdId),
          eq(actionIdempotencyRecords.idempotencyKey, input.idempotencyKey),
        ),
      )
      .for("update");

    if (existing) {
      if (existing.requestFingerprint !== input.requestFingerprint) {
        throw new RemoveIdempotencyFingerprintMismatchError();
      }

      if (!existing.itemId) {
        return { result: { removed: false, item: null }, replayed: true };
      }

      const [row] = await tx
        .select(removedPantryItemReturning)
        .from(pantryItems)
        .where(eq(pantryItems.id, existing.itemId));

      if (!row) {
        throw new Error("Idempotency record points to a missing pantry item.");
      }

      return { result: { removed: true, item: assertRemovedRow(row) }, replayed: true };
    }

    const result = await removeActivePantryItemByName(tx, input);

    await tx.insert(actionIdempotencyRecords).values({
      actionName: input.actionName,
      actorId: input.actorId,
      householdId: input.householdId,
      idempotencyKey: input.idempotencyKey,
      requestFingerprint: input.requestFingerprint,
      itemId: result.item?.id ?? null,
    });

    return { result, replayed: false };
  });
}
