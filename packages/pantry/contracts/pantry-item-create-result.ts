export interface PantryItemCreateResult {
  readonly item: {
    readonly id: string;
    readonly householdId: string;
    readonly name: string;
    readonly normalizedName: string;
    readonly category: string | null;
    readonly quantityEstimate: string | null;
    readonly confidence: number;
    readonly source: string;
    readonly eventTime: string;
    readonly estimatedExpirationAt: string | null;
    readonly insertedAt: string;
    readonly correlationId: string;
    readonly interactionId: string | null;
  };
  readonly provenance: {
    readonly actionName: "pantry.item.create";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
    readonly idempotency: {
      readonly key: string;
      readonly replayed: boolean;
      readonly persistence: "runtime-local";
      readonly scope: {
        readonly actionName: "pantry.item.create";
        readonly actorId: string;
        readonly householdId: string;
      };
    };
  };
}
