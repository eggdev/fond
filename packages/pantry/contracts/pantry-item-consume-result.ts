export interface PantryItemConsumeResult {
  readonly consumed: boolean;
  readonly item: {
    readonly id: string;
    readonly householdId: string;
    readonly name: string;
    readonly normalizedName: string;
    readonly removedAt: string;
    readonly removedCorrelationId: string;
  } | null;
  readonly provenance: {
    readonly actionName: "pantry.item.consume";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
    readonly idempotency: {
      readonly key: string;
      readonly replayed: boolean;
      readonly persistence: "runtime-local";
      readonly scope: {
        readonly actionName: "pantry.item.consume";
        readonly actorId: string;
        readonly householdId: string;
      };
    };
  };
}
