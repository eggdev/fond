import type { PantryCookableSeedResultClass } from "@repo/pantry/contracts/pantry-cookable-seed-result";
import type {
  PantryCookingInspectionClass,
  PantryCookingInspectionResult,
} from "@repo/pantry/contracts/pantry-cooking-inspection-result";
import type { PantryCookingReadinessClass } from "@repo/pantry/contracts/pantry-cooking-readiness-result";

export type PantryCookingStatusClass =
  | "ready"
  | "ready_with_inspection"
  | "blocked_by_inspection"
  | "empty";

export interface PantryCookingStatusResult {
  readonly statusClass: PantryCookingStatusClass;
  readonly inspectionClass: PantryCookingInspectionClass;
  readonly readinessClass: PantryCookingReadinessClass;
  readonly handoffResultClass: PantryCookableSeedResultClass;
  readonly safeCount: number;
  readonly inspectionCount: number;
  readonly safeHandoff: PantryCookingInspectionResult["safeHandoff"];
  readonly inspectionPreview: readonly string[];
  readonly statusLines: readonly string[];
  readonly nextReadOnlyRoutes: readonly string[];
  readonly nextReadOnlyCommands: readonly string[];
  readonly summary: string;
  readonly sourceActionName: "pantry.cooking.inspection";
  readonly provenance: {
    readonly actionName: "pantry.cooking.status";
    readonly sourceActionName: "pantry.cooking.inspection";
    readonly actorId: string;
    readonly householdId: string;
    readonly correlationId: string;
  };
}
