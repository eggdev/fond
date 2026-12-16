import { LoadFondGroups } from '@features/fond/model/load-fond-groups';
import { MealLogsQuery } from '@features/fond/model/meal-logs-query';
import { ParseMealPhoto } from '@features/fond/model/parse-meal-photo';
import { ParseReceiptPhoto } from '@features/fond/model/parse-receipt-photo';
import { ProfilesQuery } from '@features/fond/model/profiles-query';
import * as Types from '@features/fond/model/quick-actions-types';
import { SaveLoggedMeal } from '@features/fond/model/save-logged-meal';
import { SaveReceiptGroceries } from '@features/fond/model/save-receipt-groceries';
import { SendAgentChat } from '@features/fond/model/send-agent-chat';
import { ShoppingListQuery } from '@features/fond/model/shopping-list-query';
import * as TodayClock from '@features/fond/model/today-clock-query';
import { FondQueriesLayer } from '@repo/fond/ui/queries';
import * as Auth from '@repo/identity/ui/auth';
import { Effect, Layer, Option } from 'effect';
import { Command } from 'effect/ui';

/** Reads optional signed-in user name so profile resolution matches FondScreen across Quick Actions. */
export class LoadSignedInHint extends Command.Service<LoadSignedInHint>()('fond/LoadSignedInHint', {
  args: {},
  success: Types.QuickActionsMessage,
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.succeed(() =>
      Effect.gen(function* () {
        const maybeAuth = yield* Effect.serviceOption(Auth.AuthClient);
        if (Option.isNone(maybeAuth)) {
          return Types.QuickActionsMessage.SignedInHintLoaded({ signedInHint: null });
        }
        const session = yield* maybeAuth.value.getSession();
        return Types.QuickActionsMessage.SignedInHintLoaded({
          signedInHint: Option.isSome(session) ? session.value.name : null,
        });
      }),
    ),
  );
}

/** Combined layer providing all quick-action commands and their shared queries. */
export const QuickActionsCommandsLayer = Layer.mergeAll(
  FondQueriesLayer,
  ProfilesQuery.layer,
  ShoppingListQuery.layer,
  MealLogsQuery.layer,
  TodayClock.TodayClockQuery.layer,
  LoadFondGroups.layer,
  LoadSignedInHint.layer,
  ParseMealPhoto.layer,
  SaveLoggedMeal.layer,
  ParseReceiptPhoto.layer,
  SaveReceiptGroceries.layer,
  SendAgentChat.layer,
);
