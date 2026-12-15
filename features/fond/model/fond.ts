import * as AccountCommands from '@features/fond/model/account-commands';
import { AddPantryLines } from '@features/fond/model/add-pantry-lines';
import { CheckinsQuery } from '@features/fond/model/checkins-query';
import * as Messages from '@features/fond/model/fond-messages';
import * as FondMutations from '@features/fond/model/fond-mutations';
import * as UpdateHelpers from '@features/fond/model/fond-update-helpers';
import { LoadAccountInfo } from '@features/fond/model/load-account-info';
import { LoadCatalog } from '@features/fond/model/load-catalog';
import { LoadFondGroups } from '@features/fond/model/load-fond-groups';
import { MealLogsQuery } from '@features/fond/model/meal-logs-query';
import { MealVotesQuery } from '@features/fond/model/meal-votes-query';
import { PantryItemsQuery } from '@features/fond/model/pantry-items-query';
import { ProfilesQuery } from '@features/fond/model/profiles-query';
import { SeedHousehold } from '@features/fond/model/seed-household';
import { TodayClockQuery } from '@features/fond/model/today-clock-query';
import * as Access from '@repo/access/contract/access';
import type { Update } from '@repo/application/ui/update';
import { FondQueriesLayer } from '@repo/fond/ui/queries';
import { LastRejection } from '@repo/sync/ui/last-rejection';
import { Layer, Option, Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const SPACE_ID = Access.generalSpaceId;

export const FondSection = Schema.Literals(['today', 'pantry', 'meals', 'train', 'account']);
export type FondSectionType = typeof FondSection.Type;

export const FondEvents = UiSchema.TaggedEnum({
  RequestedSignIn: {},
});

export const fondDefinition = {
  name: 'FondScreen',
  props: Schema.Struct({ section: Schema.optional(FondSection) }),
  model: Messages.FondModel,
  message: Messages.FondMessage,
  events: FondEvents,
  queries: {
    pantry: { query: PantryItemsQuery, args: () => ({ spaceId: SPACE_ID }) },
    profiles: { query: ProfilesQuery, args: () => ({ spaceId: SPACE_ID }) },
    checkins: { query: CheckinsQuery, args: () => ({ spaceId: SPACE_ID }) },
    mealVotes: { query: MealVotesQuery, args: () => ({ spaceId: SPACE_ID }) },
    mealLogs: { query: MealLogsQuery, args: () => ({ spaceId: SPACE_ID }) },
    clock: { query: TodayClockQuery, args: () => ({}) },
    rejection: { query: LastRejection, args: () => ({}) },
  },
};

const FondDef = Component.define(fondDefinition);
type FondUpdate = Update<typeof FondDef>;
type FondQueries = Component.Helper<typeof FondDef>['queries'];

export function fondContent(model: Messages.FondModelType, queries: FondQueries) {
  return UpdateHelpers.deriveFondContent(model, queries);
}

export const fondLogic = {
  init: FondDef.init(($) =>
    $.set(Messages.initialFondModel)
      .run(LoadFondGroups.make({ spaceId: SPACE_ID }))
      .run(LoadCatalog.make({}))
      .run(LoadAccountInfo.make({})),
  ),

  update: {
    SelectedProfile: ($: FondUpdate, { profileId }: { readonly profileId: string }) =>
      $.evolve({ activeProfileId: profileId, weightDraft: '', stepsDraft: '' }),

    SelectedZone: ($: FondUpdate, { zone }: { readonly zone: Messages.PantryZoneFilter }) =>
      $.evolve({ zoneFilter: zone }),

    UpdatedCaptureText: ($: FondUpdate, { text }: { readonly text: string }) =>
      $.evolve({ captureText: text, pantryAddError: null }),

    SubmittedPantryLines: ($: FondUpdate) => {
      const rawText = $.model.captureText.trim();
      if (!rawText || $.model.addingPantry) {
        return $.model;
      }
      const { profileId } = UpdateHelpers.readCheckinSnapshot($.queries, $.model.activeProfileId);
      return $.evolve({ addingPantry: true, pantryAddError: null }).run(
        AddPantryLines.make({
          spaceId: SPACE_ID,
          rawText,
          addedBy: profileId,
          catalog: $.model.catalog,
        }),
      );
    },

    PantryAddFinished: (
      $: FondUpdate,
      { addedCount, error }: typeof Messages.FondMessage.cases.PantryAddFinished.Type,
    ) =>
      $.evolve({
        addingPantry: false,
        captureText: addedCount > 0 && error === null ? '' : $.model.captureText,
        pantryAddError: error,
      }),

    ConfirmedPantryMatch: (
      $: FondUpdate,
      {
        id,
        suggestedItemId,
        suggestedName,
      }: typeof Messages.FondMessage.cases.ConfirmedPantryMatch.Type,
    ) =>
      $.run(
        FondMutations.RunFondMutation.make({
          action: {
            kind: 'confirm-match',
            id,
            itemId: suggestedItemId,
            displayName: suggestedName,
          },
        }),
      ),

    KeptCustomPantryItem: ($: FondUpdate, { id }: { readonly id: string }) =>
      $.run(FondMutations.RunFondMutation.make({ action: { kind: 'keep-custom', id } })),

    SetPantryLevel: (
      $: FondUpdate,
      { id, level }: typeof Messages.FondMessage.cases.SetPantryLevel.Type,
    ) => $.run(FondMutations.RunFondMutation.make({ action: { kind: 'set-level', id, level } })),

    RemovedPantryItem: ($: FondUpdate, { id }: { readonly id: string }) =>
      $.run(FondMutations.RunFondMutation.make({ action: { kind: 'remove-pantry', id } })),

    RequestedCatalogReload: ($: FondUpdate) =>
      $.evolve({ catalogStatus: 'loading', catalogError: null }).run(LoadCatalog.make({})),

    CatalogLoaded: (
      $: FondUpdate,
      { catalog }: typeof Messages.FondMessage.cases.CatalogLoaded.Type,
    ) => $.evolve({ catalog, catalogStatus: 'ready', catalogError: null }),

    CatalogFailed: ($: FondUpdate, { error }: { readonly error: string }) =>
      $.evolve({ catalogStatus: 'error', catalogError: error }),

    RequestedSeed: ($: FondUpdate) =>
      $.model.seeding
        ? $.model
        : $.evolve({ seeding: true, seedError: null }).run(
            SeedHousehold.make({ spaceId: SPACE_ID, catalog: $.model.catalog }),
          ),

    SeedFinished: ($: FondUpdate, { error }: { readonly error: string | null }) =>
      $.evolve({ seeding: false, seedError: error }),

    ToggledCheckinHabit: (
      $: FondUpdate,
      { field, value }: typeof Messages.FondMessage.cases.ToggledCheckinHabit.Type,
    ) => {
      const snapshot = UpdateHelpers.readCheckinSnapshot($.queries, $.model.activeProfileId);
      return $.run(
        FondMutations.RunFondMutation.make({
          action: UpdateHelpers.buildHabitCheckinAction(SPACE_ID, snapshot, $.model, field, value),
        }),
      );
    },

    UpdatedWeightDraft: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ weightDraft: value }),

    UpdatedStepsDraft: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ stepsDraft: value }),

    SavedCheckinForm: ($: FondUpdate) => {
      const snapshot = UpdateHelpers.readCheckinSnapshot($.queries, $.model.activeProfileId);
      return $.run(
        FondMutations.RunFondMutation.make({
          action: UpdateHelpers.buildSavedCheckinAction(SPACE_ID, snapshot, $.model),
        }),
      );
    },

    CastMealVote: (
      $: FondUpdate,
      { recipeId, vote }: typeof Messages.FondMessage.cases.CastMealVote.Type,
    ) => {
      const { profileId, weekOf } = UpdateHelpers.readCheckinSnapshot(
        $.queries,
        $.model.activeProfileId,
      );
      return $.run(
        FondMutations.RunFondMutation.make({
          action: {
            kind: 'cast-vote',
            id: `${weekOf}:${profileId}:${recipeId}`,
            spaceId: SPACE_ID,
            weekOf,
            profileId,
            recipeId,
            vote,
          },
        }),
      );
    },

    DeletedMealLog: ($: FondUpdate, { id }: { readonly id: string }) =>
      $.run(FondMutations.RunFondMutation.make({ action: { kind: 'delete-meal', id } })),

    ToggledAddMember: ($: FondUpdate, { open }: { readonly open: boolean }) =>
      $.evolve({ addingMember: open, memberFormError: null }),

    UpdatedNewMemberName: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ newMemberName: value, memberFormError: null }),

    UpdatedNewMemberKcal: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ newMemberKcal: value }),

    UpdatedNewMemberProtein: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ newMemberProtein: value }),

    UpdatedNewMemberProgram: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ newMemberProgramId: value }),

    SubmittedNewMember: ($: FondUpdate) => {
      const name = $.model.newMemberName.trim();
      if (!name) {
        return $.evolve({ memberFormError: 'Enter a member name to add a profile.' });
      }
      const { profiles } = UpdateHelpers.readCheckinSnapshot($.queries, $.model.activeProfileId);
      const { id, action } = UpdateHelpers.buildNewMemberAction(
        SPACE_ID,
        name,
        $.model,
        profiles.length,
      );
      return $.evolve({
        addingMember: false,
        activeProfileId: id,
        newMemberName: '',
        memberFormError: null,
      }).run(FondMutations.RunFondMutation.make({ action }));
    },

    AccountLoaded: (
      $: FondUpdate,
      { user, household }: typeof Messages.FondMessage.cases.AccountLoaded.Type,
    ) => $.evolve({ accountLoading: false, accountUser: user, householdInfo: household }),

    ClickedSignIn: ($: FondUpdate) => $.emit(FondEvents.RequestedSignIn()),

    ClickedSignOut: ($: FondUpdate) =>
      $.model.signingOut
        ? $.model
        : $.evolve({
            signingOut: true,
            joinHouseholdError: null,
            joinHouseholdSuccess: null,
          }).run(AccountCommands.RunAccountAction.make({ action: { kind: 'sign-out' } })),

    AccountSignedOut: ($: FondUpdate) =>
      $.evolve({
        signingOut: false,
        accountLoading: false,
        accountUser: Option.none(),
        householdInfo: Option.none(),
        inviteCodeDraft: '',
        joinHouseholdError: null,
        joinHouseholdSuccess: null,
      }),

    UpdatedInviteCodeDraft: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ inviteCodeDraft: value, joinHouseholdError: null, joinHouseholdSuccess: null }),

    SubmittedJoinHousehold: ($: FondUpdate) => {
      if ($.model.joiningHousehold) {
        return $.model;
      }
      const inviteCode = $.model.inviteCodeDraft.trim().toUpperCase();
      if (!inviteCode) {
        return $.evolve({
          joinHouseholdError: 'Enter an invite code to join another household.',
          joinHouseholdSuccess: null,
        });
      }
      return $.evolve({
        joiningHousehold: true,
        joinHouseholdError: null,
        joinHouseholdSuccess: null,
      }).run(
        AccountCommands.RunAccountAction.make({ action: { kind: 'join-household', inviteCode } }),
      );
    },

    AccountJoinSucceeded: ($: FondUpdate) =>
      $.evolve({
        joiningHousehold: false,
        inviteCodeDraft: '',
        joinHouseholdError: null,
        joinHouseholdSuccess: 'Joined household. Shared pantry and Blueprint data synced.',
      })
        .run(LoadAccountInfo.make({}))
        .run(LoadFondGroups.make({ spaceId: SPACE_ID })),

    AccountJoinFailed: ($: FondUpdate, { error }: { readonly error: string }) =>
      $.evolve({ joiningHousehold: false, joinHouseholdError: error, joinHouseholdSuccess: null }),
  },
};

export const fondLayers = Layer.mergeAll(
  FondQueriesLayer,
  PantryItemsQuery.layer,
  ProfilesQuery.layer,
  CheckinsQuery.layer,
  MealVotesQuery.layer,
  MealLogsQuery.layer,
  TodayClockQuery.layer,
  LastRejection.layer,
  LoadCatalog.layer,
  LoadFondGroups.layer,
  LoadAccountInfo.layer,
  AccountCommands.RunAccountAction.layer,
  SeedHousehold.layer,
  AddPantryLines.layer,
  FondMutations.RunFondMutation.layer,
);
