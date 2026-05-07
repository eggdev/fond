import type {
  PantryCookingNextDeferral,
  PantryCookingNextResult,
} from "@repo/pantry/contracts/pantry-cooking-next-result";

export type PantryCookingGuideSectionId =
  | "status"
  | "safe_handoff"
  | "inspection"
  | "next_step"
  | "available_read_only_details"
  | "deferrals";

export type PantryCookingGuideDeferral = PantryCookingNextDeferral | "guide_only_deferred";

export interface PantryCookingGuideSection {
  readonly id: PantryCookingGuideSectionId;
  readonly title: string;
  readonly lines: readonly string[];
}

export interface PantryCookingGuideResult {
  readonly statusClass: PantryCookingNextResult["statusClass"];
  readonly inspectionClass: PantryCookingNextResult["inspectionClass"];
  readonly readinessClass: PantryCookingNextResult["readinessClass"];
  readonly safeHandoff: PantryCookingNextResult["safeHandoff"];
  readonly inspectionPreview: PantryCookingNextResult["inspectionPreview"];
  readonly availableReadOnlyCommands: PantryCookingNextResult["availableReadOnlyCommands"];
  readonly nextStepClass: PantryCookingNextResult["nextStepClass"];
  readonly nextCommand: PantryCookingNextResult["nextCommand"];
  readonly nextRoute: PantryCookingNextResult["nextRoute"];
  readonly guideLines: readonly string[];
  readonly guideSections: readonly PantryCookingGuideSection[];
  readonly deferredBecause: readonly PantryCookingGuideDeferral[];
  readonly sourceActionName: "pantry.cooking.next";
  readonly nextRouteSource: "/pantry/cookable/status/next";
  readonly statusRoute: "/pantry/cookable/status";
  readonly explanationRoute: "/pantry/cookable/status/explain";
  readonly provenance: {
    readonly actionName: "pantry.cooking.guide";
    readonly sourceActionName: "pantry.cooking.next";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
