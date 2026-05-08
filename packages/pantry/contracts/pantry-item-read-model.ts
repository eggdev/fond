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

export interface RemovedPantryItemPersistenceRow extends PantryItemPersistenceRow {
  readonly removedAt: Date;
  readonly removedSource: string;
  readonly removedCorrelationId: string;
  readonly removedInteractionId: string | null;
}

export type ConsumePantryItemPersistenceResult =
  | {
      readonly consumed: true;
      readonly item: RemovedPantryItemPersistenceRow;
    }
  | {
      readonly consumed: false;
      readonly item: null;
    };

export type RemovePantryItemPersistenceResult =
  | {
      readonly removed: true;
      readonly item: RemovedPantryItemPersistenceRow;
    }
  | {
      readonly removed: false;
      readonly item: null;
    };
