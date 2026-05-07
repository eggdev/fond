import type { PantryCookableSeedResultClass } from "@repo/pantry/contracts/pantry-cookable-seed-result";

export type PantryCookingReadinessClass =
  | "ready_to_cook"
  | "support_only_ready"
  | "inspect_first"
  | "empty";

export interface PantryCookingReadinessResult {
  readonly readinessClass: PantryCookingReadinessClass;
  readonly handoffResultClass: PantryCookableSeedResultClass;
  readonly safeCount: number;
  readonly checkFirstCount: number;
  readonly anchorName: string | null;
  readonly companionNames: readonly string[];
  readonly checkFirstNames: readonly string[];
  readonly summary: string;
  readonly detailRoute: "/pantry/cookable/handoff";
  readonly sourceActionName: "pantry.cooking.handoff";
  readonly provenance: {
    readonly actionName: "pantry.cooking.readiness";
    readonly sourceActionName: "pantry.cooking.handoff";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
