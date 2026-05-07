import type { PantryCookableSeedResultClass } from "@repo/pantry/contracts/pantry-cookable-seed-result";
import type {
  PantryCookingInspectionClass,
  PantryCookingInspectionResult,
} from "@repo/pantry/contracts/pantry-cooking-inspection-result";
import type { PantryCookingReadinessClass } from "@repo/pantry/contracts/pantry-cooking-readiness-result";
import type { PantryCookingStatusClass } from "@repo/pantry/contracts/pantry-cooking-status-result";

export type PantryCookingStatusExplanationDecisionFactor =
  | "safe_handoff_available"
  | "inspection_recommended"
  | "inspection_required"
  | "empty_pantry"
  | "support_only_status"
  | "recipe_generation_deferred";

export interface PantryCookingStatusExplanationResult {
  readonly statusClass: PantryCookingStatusClass;
  readonly inspectionClass: PantryCookingInspectionClass;
  readonly readinessClass: PantryCookingReadinessClass;
  readonly handoffResultClass: PantryCookableSeedResultClass;
  readonly safeHandoff: PantryCookingInspectionResult["safeHandoff"];
  readonly inspectionPreview: readonly string[];
  readonly nextReadOnlyCommands: readonly string[];
  readonly whyLines: readonly string[];
  readonly decisionFactors: readonly PantryCookingStatusExplanationDecisionFactor[];
  readonly summary: string;
  readonly statusRoute: "/pantry/cookable/status";
  readonly sourceActionName: "pantry.cooking.status";
  readonly provenance: {
    readonly actionName: "pantry.cooking.status.explain";
    readonly sourceActionName: "pantry.cooking.status";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
