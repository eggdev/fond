export interface PantryItemRemoveResultItem {
  readonly id: string;
  readonly householdId: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly removedAt: string;
  readonly removedCorrelationId: string;
}

export interface PantryItemRemoveResult {
  readonly removed: boolean;
  readonly item: PantryItemRemoveResultItem | null;
  readonly provenance: {
    readonly actionName: "pantry.item.remove";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
    readonly idempotency: {
      readonly key: string;
      readonly replayed: boolean;
      readonly persistence: "runtime-local";
      readonly scope: {
        readonly actionName: "pantry.item.remove";
        readonly actorId: string;
        readonly householdId: string;
      };
    };
  };
}
