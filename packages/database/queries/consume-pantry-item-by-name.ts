import { and, eq, isNull } from "drizzle-orm";

import type { DatabaseClient } from "@repo/database/client";
import type { PantryItemPersistenceRow } from "@repo/database/queries/create-pantry-item";
import { actionIdempotencyRecords, pantryItemEvents, pantryItems } from "@repo/database/schema";

export interface ConsumePantryItemByNameInput {
  readonly householdId: string;
  readonly normalizedName: string;
  readonly reason: "used" | "discarded";
  readonly source: string;
  readonly eventTime: Date;
  readonly correlationId: string;
  readonly interactionId?: string | null;
}

export interface ConsumeIdempotentPantryItemByNameInput extends ConsumePantryItemByNameInput {
  readonly actionName: string;
  readonly actorId: string;
  readonly idempotencyKey: string;
  readonly requestFingerprint: string;
}

export interface ConsumedPantryItemRow extends PantryItemPersistenceRow {
  readonly removedAt: Date;
  readonly removedSource: string;
  readonly removedCorrelationId: string;
  readonly removedInteractionId: string | null;
}

export type ConsumePantryItemByNameResult =
  | {
      readonly consumed: true;
      readonly item: ConsumedPantryItemRow;
    }
  | {
      readonly consumed: false;
      readonly item: null;
    };

export interface IdempotentConsumePantryItemByNameResult {
  readonly result: ConsumePantryItemByNameResult;
  readonly replayed: boolean;
}

export class ConsumeIdempotencyFingerprintMismatchError extends Error {
  constructor() {
    super("Idempotency key was already used with a different request fingerprint.");
    this.name = "ConsumeIdempotencyFingerprintMismatchError";
  }
}

const consumedPantryItemReturning = {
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

const assertConsumedRow = (row: PantryItemPersistenceRow): ConsumedPantryItemRow => {
  if (!row.removedAt || !row.removedSource || !row.removedCorrelationId) {
    throw new Error("Pantry item consume did not return consume provenance.");
  }

  return {
    ...row,
    removedAt: row.removedAt,
    removedSource: row.removedSource,
    removedCorrelationId: row.removedCorrelationId,
    removedInteractionId: row.removedInteractionId,
  };
};

const consumeActivePantryItemByName = async (
  tx: Pick<DatabaseClient["db"], "insert" | "update">,
  input: ConsumePantryItemByNameInput,
): Promise<ConsumePantryItemByNameResult> => {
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
    .returning(consumedPantryItemReturning);

  if (!updated) {
    return { consumed: false, item: null };
  }

  const item = assertConsumedRow(updated);

  await tx.insert(pantryItemEvents).values({
    householdId: item.householdId,
    itemId: item.id,
    eventType: input.reason === "used" ? "pantry.item.consumed" : "pantry.item.discarded",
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

  return { consumed: true, item };
};

export async function consumePantryItemByName(
  db: DatabaseClient["db"],
  input: ConsumePantryItemByNameInput,
): Promise<ConsumePantryItemByNameResult> {
  return db.transaction((tx) => consumeActivePantryItemByName(tx, input));
}

export async function consumeIdempotentPantryItemByName(
  db: DatabaseClient["db"],
  input: ConsumeIdempotentPantryItemByNameInput,
): Promise<IdempotentConsumePantryItemByNameResult> {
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
        throw new ConsumeIdempotencyFingerprintMismatchError();
      }

      if (!existing.itemId) {
        return { result: { consumed: false, item: null }, replayed: true };
      }

      const [row] = await tx
        .select(consumedPantryItemReturning)
        .from(pantryItems)
        .where(eq(pantryItems.id, existing.itemId));

      if (!row) {
        throw new Error("Idempotency record points to a missing pantry item.");
      }

      return { result: { consumed: true, item: assertConsumedRow(row) }, replayed: true };
    }

    const result = await consumeActivePantryItemByName(tx, input);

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
