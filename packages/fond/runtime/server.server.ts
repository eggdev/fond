import * as BlueprintServer from '@repo/fond/commands/blueprint.server';
import * as MealPlanServer from '@repo/fond/commands/meal-plan.server';
import * as MealsServer from '@repo/fond/commands/meals.server';
import * as PantryServer from '@repo/fond/commands/pantry.server';
import * as PersonalHealthServer from '@repo/fond/commands/personal-health.server';
import * as ProfileServer from '@repo/fond/commands/profiles.server';
import * as ShoppingServer from '@repo/fond/commands/shopping.server';
import * as Contract from '@repo/fond/contract/fond';
import * as AgentRoutes from '@repo/fond/runtime/agent-routes.server';
import * as FondRoutes from '@repo/fond/runtime/routes.server';
import type { SqlDatabase } from '@repo/sync/service/database';
import { migratePackage } from '@repo/sync/service/migrations';
import * as ServerPackage from '@repo/sync/service/server-package.server';

/** Runs the SQL migrations of the fond tables. */
export function migrateFond(db: SqlDatabase) {
  return migratePackage(db, 'fond', new URL('../repo/migrations', import.meta.url));
}

/**
 * The server half of the fond package: the server change of each command, its
 * HTTP routes and its migrations.
 */
export const fondServer = ServerPackage.serverPackage(Contract.fondContract, {
  changes: [
    PantryServer.addPantryItemServer,
    PantryServer.updatePantryItemServer,
    PantryServer.removePantryItemServer,
    ProfileServer.upsertProfileServer,
    ProfileServer.deleteProfileServer,
    BlueprintServer.saveCheckinServer,
    BlueprintServer.castMealVoteServer,
    BlueprintServer.clearMealVoteServer,
    MealsServer.logMealServer,
    MealsServer.updateMealLogServer,
    MealsServer.deleteMealLogServer,
    ShoppingServer.addShoppingItemServer,
    ShoppingServer.toggleShoppingItemServer,
    ShoppingServer.updateShoppingItemServer,
    ShoppingServer.removeShoppingItemServer,
    PersonalHealthServer.savePersonalVitalsServer,
    PersonalHealthServer.logPersonalWorkoutServer,
    MealPlanServer.assignMealPlanSlotServer,
    MealPlanServer.clearMealPlanSlotServer,
  ],
  jobs: [],
  routes: [
    FondRoutes.fondCatalogRouteHandler,
    FondRoutes.fondParsePantryRouteHandler,
    FondRoutes.fondSeedRouteHandler,
    FondRoutes.fondCalendarRouteHandler,
    AgentRoutes.fondParseMealPhotoRouteHandler,
    AgentRoutes.fondParseReceiptPhotoRouteHandler,
    AgentRoutes.fondAgentChatRouteHandler,
  ],
  migrate: migrateFond,
});
