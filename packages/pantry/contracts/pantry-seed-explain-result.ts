import type {
  PantryCookableCandidate,
  PantryCookableRiskReason,
  PantryCookableRiskyCandidate,
} from "@repo/pantry/contracts/pantry-cookable-list-result";
import type { PantryCookableSeedResultClass } from "@repo/pantry/contracts/pantry-cookable-seed-result";

export type PantrySeedExplainAnchorReasonCode = "use_soon" | "fresh" | "no_urgent_cook_first";

export interface PantrySeedExplainReason<Item = PantryCookableCandidate> {
  readonly itemId?: string;
  readonly item: Item;
  readonly reasons: readonly (PantryCookableRiskReason | PantrySeedExplainAnchorReasonCode)[];
  readonly explanation: string;
}

export interface PantrySeedExplainResult {
  readonly resultClass: PantryCookableSeedResultClass;
  readonly anchor: PantryCookableCandidate | null;
  readonly companions: readonly PantryCookableCandidate[];
  readonly checkFirst: readonly PantryCookableRiskyCandidate[];
  readonly anchorReason: PantrySeedExplainReason | null;
  readonly companionReasons: readonly PantrySeedExplainReason[];
  readonly excludedReasons: readonly PantrySeedExplainReason<PantryCookableRiskyCandidate>[];
  readonly selectionRules: readonly string[];
  readonly explanation: string;
  readonly provenance: {
    readonly actionName: "pantry.seed.explain";
    readonly seedActionName: "pantry.cookable.seed";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
