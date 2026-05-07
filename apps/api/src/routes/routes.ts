import type { ApiRoute } from "@/contracts/api-route";
import { pantryContentsListRoute } from "@/routes/pantry-contents-list-route";
import { pantryCookableBriefRoute } from "@/routes/pantry-cookable-brief-route";
import { pantryCookableExplainRoute } from "@/routes/pantry-cookable-explain-route";
import { pantryCookingEntryRoute } from "@/routes/pantry-cooking-entry-route";
import { pantryCookingGuideRoute } from "@/routes/pantry-cooking-guide-route";
import { pantryCookingHandoffRoute } from "@/routes/pantry-cooking-handoff-route";
import { pantryCookingInspectionRoute } from "@/routes/pantry-cooking-inspection-route";
import { pantryCookingNextRoute } from "@/routes/pantry-cooking-next-route";
import { pantryCookingReadinessRoute } from "@/routes/pantry-cooking-readiness-route";
import { pantryCookingStatusExplanationRoute } from "@/routes/pantry-cooking-status-explanation-route";
import { pantryCookingStatusRoute } from "@/routes/pantry-cooking-status-route";
import { pantryCookableRoute } from "@/routes/pantry-cookable-route";
import { pantryCookableSeedRoute } from "@/routes/pantry-cookable-seed-route";
import { pantrySeedExplainRoute } from "@/routes/pantry-seed-explain-route";
import { pantryItemCreateRoute } from "@/routes/pantry-item-create-route";
import { pantryItemConsumeRoute } from "@/routes/pantry-item-consume-route";
import { pantryItemRemoveRoute } from "@/routes/pantry-item-remove-route";
import { recipesCheckRoute } from "@/routes/recipes-check-route";
import { recipesCreateRoute } from "@/routes/recipes-create-route";
import { recipesCookRoute } from "@/routes/recipes-cook-route";
import { recipesListRoute } from "@/routes/recipes-list-route";
import { recipesShowRoute } from "@/routes/recipes-show-route";
import { sessionWhoamiRoute } from "@/routes/session-whoami-route";
import { setupBootstrapRoute } from "@/routes/setup-bootstrap-route";
import { setupStatusRoute } from "@/routes/setup-status-route";

export const apiRoutes: readonly ApiRoute[] = [
  sessionWhoamiRoute,
  setupBootstrapRoute,
  setupStatusRoute,
  recipesCreateRoute,
  recipesListRoute,
  recipesShowRoute,
  recipesCookRoute,
  recipesCheckRoute,
  pantryItemCreateRoute,
  pantryItemConsumeRoute,
  pantryItemRemoveRoute,
  pantryContentsListRoute,
  pantryCookableBriefRoute,
  pantryCookableSeedRoute,
  pantrySeedExplainRoute,
  pantryCookingHandoffRoute,
  pantryCookingReadinessRoute,
  pantryCookingInspectionRoute,
  pantryCookingStatusRoute,
  pantryCookingStatusExplanationRoute,
  pantryCookingNextRoute,
  pantryCookingGuideRoute,
  pantryCookingEntryRoute,
  pantryCookableExplainRoute,
  pantryCookableRoute,
];
