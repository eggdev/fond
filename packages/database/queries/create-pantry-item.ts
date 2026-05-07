import { and, eq } from "drizzle-orm";

import type { DatabaseClient } from "@repo/database/client";
import { actionIdempotencyRecords, pantryItemEvents, pantryItems } from "@repo/database/schema";

export interface CreatePantryItemInput {
  readonly householdId: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly category?: string | null;
  readonly quantityEstimate?: string | null;
  readonly confidence: number;
  readonly source: string;
  readonly eventTime: Date;
  readonly estimatedExpirationAt?: Date | null;
  readonly correlationId: string;
  readonly interactionId?: string | null;
}

export interface PantryItemPersistenceRow {
  readonly id: string;
  readonly householdId: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly category: string | null;
  readonly quantityEstimate: string | null;
  readonly confidence: number;
  readonly source: string;
  readonly eventTime: Date;
  readonly estimatedExpirationAt: Date | null;
  readonly insertedAt: Date;
  readonly correlationId: string;
  readonly interactionId: string | null;
  readonly removedAt: Date | null;
  readonly removedSource: string | null;
  readonly removedCorrelationId: string | null;
  readonly removedInteractionId: string | null;
}

export interface CreateIdempotentPantryItemInput extends CreatePantryItemInput {
  readonly actionName: string;
  readonly actorId: string;
  readonly idempotencyKey: string;
  readonly requestFingerprint: string;
}

export interface IdempotentPantryItemPersistenceResult {
  readonly row: PantryItemPersistenceRow;
  readonly replayed: boolean;
}

export class IdempotencyFingerprintMismatchError extends Error {
  constructor() {
    super("Idempotency key was already used with a different request fingerprint.");
    this.name = "IdempotencyFingerprintMismatchError";
  }
}

const pantryItemReturning = {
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

const insertPantryItem = async (
  tx: Pick<DatabaseClient["db"], "insert">,
  input: CreatePantryItemInput,
): Promise<PantryItemPersistenceRow> => {
  const values = {
    householdId: input.householdId,
    name: input.name,
    normalizedName: input.normalizedName,
    category: input.category ?? null,
    quantityEstimate: input.quantityEstimate ?? null,
    confidence: input.confidence,
    source: input.source,
    eventTime: input.eventTime,
    estimatedExpirationAt: input.estimatedExpirationAt ?? null,
    correlationId: input.correlationId,
    interactionId: input.interactionId ?? null,
  };

  const [item] = await tx.insert(pantryItems).values(values).returning(pantryItemReturning);

  if (!item) {
    throw new Error("Failed to create pantry item.");
  }

  await tx.insert(pantryItemEvents).values({
    ...values,
    itemId: item.id,
    eventType: "pantry.item.created",
  });

  return item;
};

export async function createPantryItem(
  db: DatabaseClient["db"],
  input: CreatePantryItemInput,
): Promise<PantryItemPersistenceRow> {
  return db.transaction((tx) => insertPantryItem(tx, input));
}

export async function createIdempotentPantryItem(
  db: DatabaseClient["db"],
  input: CreateIdempotentPantryItemInput,
): Promise<IdempotentPantryItemPersistenceResult> {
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
        throw new IdempotencyFingerprintMismatchError();
      }

      if (!existing.itemId) {
        throw new Error("Idempotency record is missing the pantry item reference.");
      }

      const [row] = await tx
        .select(pantryItemReturning)
        .from(pantryItems)
        .where(eq(pantryItems.id, existing.itemId));

      if (!row) {
        throw new Error("Idempotency record points to a missing pantry item.");
      }

      return { row, replayed: true };
    }

    const row = await insertPantryItem(tx, input);

    await tx.insert(actionIdempotencyRecords).values({
      actionName: input.actionName,
      actorId: input.actorId,
      householdId: input.householdId,
      idempotencyKey: input.idempotencyKey,
      requestFingerprint: input.requestFingerprint,
      itemId: row.id,
    });

    return { row, replayed: false };
  });
}
