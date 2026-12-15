import * as BlueprintServer from '@repo/fond/commands/blueprint.server';
import * as PantryServer from '@repo/fond/commands/pantry.server';
import { upsertProfileServer } from '@repo/fond/commands/profiles.server';
import * as Contract from '@repo/fond/contract/fond';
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
    upsertProfileServer,
    BlueprintServer.saveCheckinServer,
    BlueprintServer.castMealVoteServer,
  ],
  jobs: [],
  routes: [
    FondRoutes.fondCatalogRouteHandler,
    FondRoutes.fondParsePantryRouteHandler,
    FondRoutes.fondSeedRouteHandler,
    FondRoutes.fondCalendarRouteHandler,
  ],
  migrate: migrateFond,
});
