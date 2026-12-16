import { CheckinsQuery } from '@features/fond/model/checkins-query';
import * as Messages from '@features/fond/model/fond-messages';
import { MealLogsQuery } from '@features/fond/model/meal-logs-query';
import { MealPlanQuery } from '@features/fond/model/meal-plan-query';
import { MealVotesQuery } from '@features/fond/model/meal-votes-query';
import { PantryItemsQuery } from '@features/fond/model/pantry-items-query';
import { PersonalVitalsQuery } from '@features/fond/model/personal-vitals-query';
import { PersonalWorkoutsQuery } from '@features/fond/model/personal-workouts-query';
import { ProfilesQuery } from '@features/fond/model/profiles-query';
import { ShoppingListQuery } from '@features/fond/model/shopping-list-query';
import * as TodayClock from '@features/fond/model/today-clock-query';
import * as Access from '@repo/access/contract/access';
import type { Update } from '@repo/application/ui/update';
import { LastRejection } from '@repo/sync/ui/last-rejection';
import { Option, Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const SPACE_ID = Access.generalSpaceId;

export const FondSection = Schema.Literals(['today', 'pantry', 'meals', 'train', 'account']);
export type FondSectionType = typeof FondSection.Type;

export const FondEvents = UiSchema.TaggedEnum({
  RequestedSignIn: {},
  SelectedProfile: { profileId: Schema.String },
  RequestedSection: { section: FondSection },
});

export const fondDefinition = {
  name: 'FondScreen',
  props: Schema.Struct({
    section: Schema.optional(FondSection),
    initialPantryTab: Schema.optional(Messages.PantryTabSchema),
    activeProfileId: Schema.optional(Schema.String),
  }),
  model: Messages.FondModel,
  message: Messages.FondMessage,
  events: FondEvents,
  queries: {
    pantry: { query: PantryItemsQuery, args: () => ({ spaceId: SPACE_ID }) },
    profiles: { query: ProfilesQuery, args: () => ({ spaceId: SPACE_ID }) },
    checkins: { query: CheckinsQuery, args: () => ({ spaceId: SPACE_ID }) },
    mealVotes: { query: MealVotesQuery, args: () => ({ spaceId: SPACE_ID }) },
    mealLogs: { query: MealLogsQuery, args: () => ({ spaceId: SPACE_ID }) },
    shoppingList: { query: ShoppingListQuery, args: () => ({ spaceId: SPACE_ID }) },
    mealPlan: { query: MealPlanQuery, args: () => ({ spaceId: SPACE_ID }) },
    personalVitals: {
      query: PersonalVitalsQuery,
      args: ({ model }: { readonly model: Messages.FondModelType }) => ({
        userId: Option.isSome(model.accountUser) ? model.accountUser.value.id : '',
      }),
    },
    personalWorkouts: {
      query: PersonalWorkoutsQuery,
      args: ({ model }: { readonly model: Messages.FondModelType }) => ({
        userId: Option.isSome(model.accountUser) ? model.accountUser.value.id : '',
      }),
    },
    clock: { query: TodayClock.TodayClockQuery, args: () => ({}) },
    rejection: { query: LastRejection, args: () => ({}) },
  },
};

export const FondDef = Component.define(fondDefinition);
export type FondUpdate = Update<typeof FondDef>;
