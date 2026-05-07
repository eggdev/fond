import type {
  PantryCookableCandidate,
  PantryCookableRiskyCandidate,
} from "@repo/pantry/contracts/pantry-cookable-list-result";

export type PantryCookableBriefResultClass =
  | "ready"
  | "support_only"
  | "no_safe_candidates"
  | "empty";

export interface PantryCookableBriefResult {
  readonly resultClass: PantryCookableBriefResultClass;
  readonly focus: readonly PantryCookableCandidate[];
  readonly supporting: readonly PantryCookableCandidate[];
  readonly checkFirst: readonly PantryCookableRiskyCandidate[];
  readonly brief: string;
  readonly provenance: {
    readonly actionName: "pantry.cookable.brief";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
