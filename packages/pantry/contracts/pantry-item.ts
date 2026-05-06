export interface PantryItemRecord {
  readonly id: string;
  readonly householdId: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly category: string | null;
  readonly quantityEstimate: string | null;
  readonly confidence: number;
  readonly source: string;
  readonly eventTime: Date;
  readonly insertedAt: Date;
  readonly correlationId: string;
  readonly interactionId: string | null;
}

export interface CreatePantryItemPersistenceInput {
  readonly householdId: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly category?: string | null;
  readonly quantityEstimate?: string | null;
  readonly confidence: number;
  readonly source: string;
  readonly eventTime: Date;
  readonly correlationId: string;
  readonly interactionId?: string | null;
}

export interface ListPantryContentsInput {
  readonly householdId: string;
}
