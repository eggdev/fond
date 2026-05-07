import type {
  PantryCookableCandidate,
  PantryCookableRiskyCandidate,
} from "@repo/pantry/contracts/pantry-cookable-list-result";

export type PantryCookableSeedResultClass =
  | "ready"
  | "support_only"
  | "no_safe_candidates"
  | "empty";

export interface PantryCookableSeedResult {
  readonly resultClass: PantryCookableSeedResultClass;
  readonly anchor: PantryCookableCandidate | null;
  readonly companions: readonly PantryCookableCandidate[];
  readonly checkFirst: readonly PantryCookableRiskyCandidate[];
  readonly seed: string;
  readonly provenance: {
    readonly actionName: "pantry.cookable.seed";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
