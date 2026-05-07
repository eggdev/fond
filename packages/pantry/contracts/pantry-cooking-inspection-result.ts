import type { PantryCookableSeedResultClass } from "@repo/pantry/contracts/pantry-cookable-seed-result";
import type { PantryCookingReadinessClass } from "@repo/pantry/contracts/pantry-cooking-readiness-result";

export type PantryCookingInspectionClass =
  | "no_inspection_needed"
  | "inspection_recommended"
  | "inspection_required"
  | "empty";

export interface PantryCookingInspectionItem {
  readonly name: string;
  readonly position: number;
  readonly instruction: "Inspect pantry evidence before cooking with this item.";
}

export interface PantryCookingInspectionResult {
  readonly inspectionClass: PantryCookingInspectionClass;
  readonly readinessClass: PantryCookingReadinessClass;
  readonly handoffResultClass: PantryCookableSeedResultClass;
  readonly safeCount: number;
  readonly checkFirstCount: number;
  readonly safeHandoff: {
    readonly anchorName: string | null;
    readonly companionNames: readonly string[];
  };
  readonly inspectionItems: readonly PantryCookingInspectionItem[];
  readonly checklist: readonly string[];
  readonly summary: string;
  readonly readinessRoute: "/pantry/cookable/readiness";
  readonly detailRoute: "/pantry/cookable/handoff";
  readonly sourceActionName: "pantry.cooking.readiness";
  readonly provenance: {
    readonly actionName: "pantry.cooking.inspection";
    readonly sourceActionName: "pantry.cooking.readiness";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
