import type { PantryCookingInspectionResult } from "@repo/pantry/contracts/pantry-cooking-inspection-result";
import type { PantryCookingReadinessClass } from "@repo/pantry/contracts/pantry-cooking-readiness-result";
import type { PantryCookingStatusClass } from "@repo/pantry/contracts/pantry-cooking-status-result";
import type { PantryCookingStatusExplanationResult } from "@repo/pantry/contracts/pantry-cooking-status-explanation-result";

export type PantryCookingNextStepClass =
  | "open_handoff"
  | "inspect_first"
  | "explain_status"
  | "no_read_only_step";

export type PantryCookingNextDeferral =
  | "recipe_generation_deferred"
  | "grocery_generation_deferred"
  | "pantry_mutation_deferred"
  | "cooking_session_deferred";

export interface PantryCookingNextResult {
  readonly statusClass: PantryCookingStatusClass;
  readonly inspectionClass: PantryCookingStatusExplanationResult["inspectionClass"];
  readonly readinessClass: PantryCookingReadinessClass;
  readonly safeHandoff: PantryCookingInspectionResult["safeHandoff"];
  readonly inspectionPreview: readonly string[];
  readonly availableReadOnlyCommands: readonly string[];
  readonly nextStepClass: PantryCookingNextStepClass;
  readonly nextCommand: string | null;
  readonly nextRoute: string | null;
  readonly whyNext: readonly string[];
  readonly deferredBecause: readonly PantryCookingNextDeferral[];
  readonly sourceActionName: "pantry.cooking.status.explain";
  readonly statusRoute: "/pantry/cookable/status";
  readonly explanationRoute: "/pantry/cookable/status/explain";
  readonly provenance: {
    readonly actionName: "pantry.cooking.next";
    readonly sourceActionName: "pantry.cooking.status.explain";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
