import { LoadFondGroups } from '@features/fond/model/load-fond-groups';
import { ParseMealPhoto } from '@features/fond/model/parse-meal-photo';
import { ParseReceiptPhoto } from '@features/fond/model/parse-receipt-photo';
import { ProfilesQuery } from '@features/fond/model/profiles-query';
import { SaveLoggedMeal } from '@features/fond/model/save-logged-meal';
import { SaveReceiptGroceries } from '@features/fond/model/save-receipt-groceries';
import { SendAgentChat } from '@features/fond/model/send-agent-chat';
import { ShoppingListQuery } from '@features/fond/model/shopping-list-query';
import * as TodayClock from '@features/fond/model/today-clock-query';
import { FondQueriesLayer } from '@repo/fond/ui/queries';
import { Layer } from 'effect';

/** Combined layer providing all quick-action commands and their shared queries. */
export const QuickActionsCommandsLayer = Layer.mergeAll(
  FondQueriesLayer,
  ProfilesQuery.layer,
  ShoppingListQuery.layer,
  TodayClock.TodayClockQuery.layer,
  LoadFondGroups.layer,
  ParseMealPhoto.layer,
  SaveLoggedMeal.layer,
  ParseReceiptPhoto.layer,
  SaveReceiptGroceries.layer,
  SendAgentChat.layer,
);
