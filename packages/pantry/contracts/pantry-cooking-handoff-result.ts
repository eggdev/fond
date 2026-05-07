import type {
  PantryCookableCandidate,
  PantryCookableRiskyCandidate,
} from "@repo/pantry/contracts/pantry-cookable-list-result";
import type { PantryCookableSeedResultClass } from "@repo/pantry/contracts/pantry-cookable-seed-result";
import type { PantrySeedExplainReason } from "@repo/pantry/contracts/pantry-seed-explain-result";

export interface PantryCookingHandoffSeed {
  readonly anchor: PantryCookableCandidate | null;
  readonly companions: readonly PantryCookableCandidate[];
  readonly checkFirst: readonly PantryCookableRiskyCandidate[];
}

export interface PantryCookingHandoffRationale {
  readonly anchorReason: PantrySeedExplainReason | null;
  readonly companionReasons: readonly PantrySeedExplainReason[];
  readonly excludedReasons: readonly PantrySeedExplainReason<PantryCookableRiskyCandidate>[];
  readonly selectionRules: readonly string[];
  readonly explanation: string;
}

export interface PantryCookingHandoffPacket {
  readonly anchorName: string | null;
  readonly companionNames: readonly string[];
  readonly avoidNames: readonly string[];
  readonly reasonSummary: string;
  readonly sourceActionName: "pantry.seed.explain";
  readonly noRecipeGenerated: true;
}

export interface PantryCookingHandoffResult {
  readonly resultClass: PantryCookableSeedResultClass;
  readonly seed: PantryCookingHandoffSeed;
  readonly rationale: PantryCookingHandoffRationale;
  readonly safeToUse: readonly PantryCookableCandidate[];
  readonly checkFirst: readonly PantryCookableRiskyCandidate[];
  readonly handoff: string;
  readonly packet: PantryCookingHandoffPacket;
  readonly provenance: {
    readonly actionName: "pantry.cooking.handoff";
    readonly sourceActionName: "pantry.seed.explain";
    readonly seedActionName: "pantry.cookable.seed";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
