import type {
  PantryCookableCandidate,
  PantryCookableRiskReason,
} from "@repo/pantry/contracts/pantry-cookable-list-result";

export type PantryCookableExplainResultClass =
  | "safe_primary"
  | "safe_supporting"
  | "check_first"
  | "not_found";

export interface PantryCookableExplainResult {
  readonly item: PantryCookableCandidate | null;
  readonly matchedCount: number;
  readonly reasons: readonly PantryCookableRiskReason[];
  readonly resultClass: PantryCookableExplainResultClass;
  readonly explanation: string;
  readonly provenance: {
    readonly actionName: "pantry.cookable.explain";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
