import type { FreshnessStatus } from "@repo/pantry/domain/pantry-freshness";

export type PantryContentsListResultClass = "empty" | "ok" | "attention_needed";

export interface PantryContentsListItemSignals {
  readonly effectiveConfidence: number;
  readonly freshnessStatus: FreshnessStatus;
  readonly lowConfidence: boolean;
  readonly stale: boolean;
}

export interface PantryContentsListItem {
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
  readonly signals: PantryContentsListItemSignals;
}

export interface PantryContentsListSummary {
  readonly itemCount: number;
  readonly lowConfidenceCount: number;
  readonly staleCount: number;
  readonly freshness: {
    readonly expiredCount: number;
    readonly unknownCount: number;
    readonly useSoonCount: number;
  };
  readonly resultClass: PantryContentsListResultClass;
}

export interface PantryContentsListResult {
  readonly items: readonly PantryContentsListItem[];
  readonly summary: PantryContentsListSummary;
  readonly provenance: {
    readonly actionName: "pantry.contents.list";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
