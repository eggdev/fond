import type { PantryCookingGuideDeferral } from "@repo/pantry/contracts/pantry-cooking-guide-result";
import type { PantryCookingNextResult } from "@repo/pantry/contracts/pantry-cooking-next-result";

export type PantryCookingEntryState = "ready" | "inspect_first" | "support_only" | "empty";

export type PantryCookingEntryDeferral = PantryCookingGuideDeferral | "entry_only_deferred";

export interface PantryCookingEntryResult {
  readonly entryState: PantryCookingEntryState;
  readonly headline: string;
  readonly primaryCommand: string | null;
  readonly primaryRoute: string | null;
  readonly guideCommand: string;
  readonly guideRoute: "/pantry/cookable/status/guide";
  readonly statusClass: PantryCookingNextResult["statusClass"];
  readonly inspectionClass: PantryCookingNextResult["inspectionClass"];
  readonly readinessClass: PantryCookingNextResult["readinessClass"];
  readonly safeHandoff: PantryCookingNextResult["safeHandoff"];
  readonly inspectionPreview: PantryCookingNextResult["inspectionPreview"];
  readonly availableReadOnlyCommands: PantryCookingNextResult["availableReadOnlyCommands"];
  readonly nextStepClass: PantryCookingNextResult["nextStepClass"];
  readonly entryLines: readonly string[];
  readonly deferredBecause: readonly PantryCookingEntryDeferral[];
  readonly sourceActionName: "pantry.cooking.guide";
  readonly provenance: {
    readonly actionName: "pantry.cooking.entry";
    readonly sourceActionName: "pantry.cooking.guide";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
