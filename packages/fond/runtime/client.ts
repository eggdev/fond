import * as BlueprintCommands from '@repo/fond/commands/blueprint';
import * as MealsCommands from '@repo/fond/commands/meals';
import * as PantryCommands from '@repo/fond/commands/pantry';
import { upsertProfileLocal } from '@repo/fond/commands/profiles';
import * as ShoppingCommands from '@repo/fond/commands/shopping';
import * as Contract from '@repo/fond/contract/fond';
import * as Define from '@repo/sync/contract/define';

/**
 * The client half of the fond package: its contract and the local change of
 * each command that shows at once.
 */
export const fondClient = Define.clientPackage(Contract.fondContract, [
  PantryCommands.addPantryItemLocal,
  PantryCommands.updatePantryItemLocal,
  PantryCommands.removePantryItemLocal,
  upsertProfileLocal,
  BlueprintCommands.saveCheckinLocal,
  BlueprintCommands.castMealVoteLocal,
  MealsCommands.logMealLocal,
  MealsCommands.deleteMealLogLocal,
  ShoppingCommands.addShoppingItemLocal,
  ShoppingCommands.toggleShoppingItemLocal,
  ShoppingCommands.removeShoppingItemLocal,
]);
