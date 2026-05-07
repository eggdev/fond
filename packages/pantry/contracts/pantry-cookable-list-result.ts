import type { FreshnessStatus } from "@repo/pantry/domain/pantry-freshness";

export type PantryCookableRiskReason = "expired" | "unknown_freshness" | "low_confidence" | "stale";

export type PantryCookableListResultClass = "ok" | "no_safe_candidates" | "empty";

export interface PantryCookableCandidate {
  readonly id: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly quantityEstimate: string | null;
  readonly category: string | null;
  readonly estimatedExpirationAt: string | null;
  readonly freshnessStatus: FreshnessStatus;
  readonly effectiveConfidence: number;
}

export interface PantryCookableRiskyCandidate extends PantryCookableCandidate {
  readonly reasons: readonly PantryCookableRiskReason[];
}

export interface PantryCookableListSummary {
  readonly primaryCount: number;
  readonly supportingCount: number;
  readonly riskyCount: number;
  readonly resultClass: PantryCookableListResultClass;
}

export interface PantryCookableListResult {
  readonly primary: readonly PantryCookableCandidate[];
  readonly supporting: readonly PantryCookableCandidate[];
  readonly risky: readonly PantryCookableRiskyCandidate[];
  readonly summary: PantryCookableListSummary;
  readonly provenance: {
    readonly actionName: "pantry.cookable.list";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
