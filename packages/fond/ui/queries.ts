import { DailyCheckinById } from '@repo/fond/ui/daily-checkin';
import { DailyCheckinIds } from '@repo/fond/ui/daily-checkin-ids';
import { HouseholdProfileById } from '@repo/fond/ui/household-profile';
import { HouseholdProfileIds } from '@repo/fond/ui/household-profile-ids';
import { MealLogById } from '@repo/fond/ui/meal-log';
import { MealLogIds } from '@repo/fond/ui/meal-log-ids';
import { MealVoteById } from '@repo/fond/ui/meal-vote';
import { MealVoteIds } from '@repo/fond/ui/meal-vote-ids';
import { PantryItemById } from '@repo/fond/ui/pantry-item';
import { PantryItemIds } from '@repo/fond/ui/pantry-item-ids';
import { ShoppingItemById } from '@repo/fond/ui/shopping-item';
import { ShoppingItemIds } from '@repo/fond/ui/shopping-item-ids';
import { Layer } from 'effect';

/** Combined layer providing all Fond client stream queries over `ClientSync`. */
export const FondQueriesLayer = Layer.mergeAll(
  PantryItemIds.layer,
  PantryItemById.layer,
  HouseholdProfileIds.layer,
  HouseholdProfileById.layer,
  DailyCheckinIds.layer,
  DailyCheckinById.layer,
  MealVoteIds.layer,
  MealVoteById.layer,
  MealLogIds.layer,
  MealLogById.layer,
  ShoppingItemIds.layer,
  ShoppingItemById.layer,
);
