import { AddPantryLines } from '@features/fond/model/add-pantry-lines';
import { CheckinsQuery } from '@features/fond/model/checkins-query';
import * as Messages from '@features/fond/model/fond-messages';
import * as FondMutations from '@features/fond/model/fond-mutations';
import * as UpdateHelpers from '@features/fond/model/fond-update-helpers';
import { LoadCatalog } from '@features/fond/model/load-catalog';
import { LoadFondGroups } from '@features/fond/model/load-fond-groups';
import { MealVotesQuery } from '@features/fond/model/meal-votes-query';
import { PantryItemsQuery } from '@features/fond/model/pantry-items-query';
import * as PantryState from '@features/fond/model/pantry-state';
import { ProfilesQuery } from '@features/fond/model/profiles-query';
import { SeedHousehold } from '@features/fond/model/seed-household';
import { TodayClockQuery } from '@features/fond/model/today-clock-query';
import * as Access from '@repo/access/contract/access';
import type { Update } from '@repo/application/ui/update';
import { FondQueriesLayer } from '@repo/fond/ui/queries';
import { LastRejection } from '@repo/sync/ui/last-rejection';
import { Layer, Option } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';

const SPACE_ID = Access.generalSpaceId;
const FALLBACK_TODAY = '2026-12-15';
const FALLBACK_WEEK_OF = '2026-12-14';

export const fondDefinition = {
  name: 'FondScreen',
  model: Messages.FondModel,
  message: Messages.FondMessage,
  queries: {
    pantry: { query: PantryItemsQuery, args: () => ({ spaceId: SPACE_ID }) },
    profiles: { query: ProfilesQuery, args: () => ({ spaceId: SPACE_ID }) },
    checkins: { query: CheckinsQuery, args: () => ({ spaceId: SPACE_ID }) },
    mealVotes: { query: MealVotesQuery, args: () => ({ spaceId: SPACE_ID }) },
    clock: { query: TodayClockQuery, args: () => ({}) },
    rejection: { query: LastRejection, args: () => ({}) },
  },
};

const FondDef = Component.define(fondDefinition);

function readClock(queries: Component.Helper<typeof FondDef>['queries']) {
  return AsyncResult.isSuccess(queries.clock)
    ? queries.clock.value
    : { todayDate: FALLBACK_TODAY, weekOf: FALLBACK_WEEK_OF };
}

function readCheckinSnapshot(
  queries: Component.Helper<typeof FondDef>['queries'],
  selectedProfileId: string,
): UpdateHelpers.CheckinSnapshot {
  const profiles = AsyncResult.isSuccess(queries.profiles) ? queries.profiles.value : [];
  const checkins = AsyncResult.isSuccess(queries.checkins) ? queries.checkins.value : [];
  const { todayDate, weekOf } = readClock(queries);
  const profileId = PantryState.resolveActiveProfileId(selectedProfileId, profiles);
  const existing =
    checkins.find((entry) => entry.profileId === profileId && entry.date === todayDate) ?? null;
  return { profileId, todayDate, weekOf, existing, profiles };
}

export function fondContent(
  model: Messages.FondModelType,
  queries: Component.Helper<typeof FondDef>['queries'],
) {
  const pantryItems = AsyncResult.isSuccess(queries.pantry) ? queries.pantry.value : [];
  const profiles = AsyncResult.isSuccess(queries.profiles) ? queries.profiles.value : [];
  const checkins = AsyncResult.isSuccess(queries.checkins) ? queries.checkins.value : [];
  const mealVotes = AsyncResult.isSuccess(queries.mealVotes) ? queries.mealVotes.value : [];
  const { todayDate, weekOf } = readClock(queries);
  const maybeRejection = AsyncResult.isSuccess(queries.rejection)
    ? Option.fromNullishOr(queries.rejection.value)
    : Option.none();
  const loadingSync =
    AsyncResult.isInitial(queries.pantry) || AsyncResult.isInitial(queries.profiles);

  return {
    loadingSync,
    maybeRejection,
    state: PantryState.deriveFondViewState({
      pantryItems,
      profiles,
      checkins,
      mealVotes,
      catalog: model.catalog,
      selectedProfileId: model.activeProfileId,
      zoneFilter: model.zoneFilter,
      todayDate,
      weekOf,
    }),
  };
}

export const fondLogic = {
  init: FondDef.init(($) =>
    $.set(Messages.initialFondModel)
      .run(LoadFondGroups.make({ spaceId: SPACE_ID }))
      .run(LoadCatalog.make({})),
  ),

  update: {
    SelectedTab: (
      $: Update<typeof FondDef>,
      { tab }: typeof Messages.FondMessage.cases.SelectedTab.Type,
    ) => $.evolve({ activeTab: tab }),

    SelectedProfile: (
      $: Update<typeof FondDef>,
      { profileId }: typeof Messages.FondMessage.cases.SelectedProfile.Type,
    ) => $.evolve({ activeProfileId: profileId, weightDraft: '', stepsDraft: '' }),

    SelectedZone: (
      $: Update<typeof FondDef>,
      { zone }: typeof Messages.FondMessage.cases.SelectedZone.Type,
    ) => $.evolve({ zoneFilter: zone }),

    UpdatedCaptureText: (
      $: Update<typeof FondDef>,
      { text }: typeof Messages.FondMessage.cases.UpdatedCaptureText.Type,
    ) => $.evolve({ captureText: text, pantryAddError: null }),

    SubmittedPantryLines: ($: Update<typeof FondDef>) => {
      const rawText = $.model.captureText.trim();
      if (!rawText || $.model.addingPantry) {
        return $.model;
      }
      const { profileId } = readCheckinSnapshot($.queries, $.model.activeProfileId);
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
      $: Update<typeof FondDef>,
      { addedCount, error }: typeof Messages.FondMessage.cases.PantryAddFinished.Type,
    ) =>
      $.evolve({
        addingPantry: false,
        captureText: addedCount > 0 && error === null ? '' : $.model.captureText,
        pantryAddError: error,
      }),

    ConfirmedPantryMatch: (
      $: Update<typeof FondDef>,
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

    KeptCustomPantryItem: (
      $: Update<typeof FondDef>,
      { id }: typeof Messages.FondMessage.cases.KeptCustomPantryItem.Type,
    ) => $.run(FondMutations.RunFondMutation.make({ action: { kind: 'keep-custom', id } })),

    SetPantryLevel: (
      $: Update<typeof FondDef>,
      { id, level }: typeof Messages.FondMessage.cases.SetPantryLevel.Type,
    ) => $.run(FondMutations.RunFondMutation.make({ action: { kind: 'set-level', id, level } })),

    RemovedPantryItem: (
      $: Update<typeof FondDef>,
      { id }: typeof Messages.FondMessage.cases.RemovedPantryItem.Type,
    ) => $.run(FondMutations.RunFondMutation.make({ action: { kind: 'remove-pantry', id } })),

    RequestedCatalogReload: ($: Update<typeof FondDef>) =>
      $.evolve({ catalogStatus: 'loading', catalogError: null }).run(LoadCatalog.make({})),

    CatalogLoaded: (
      $: Update<typeof FondDef>,
      { catalog }: typeof Messages.FondMessage.cases.CatalogLoaded.Type,
    ) => $.evolve({ catalog, catalogStatus: 'ready', catalogError: null }),

    CatalogFailed: (
      $: Update<typeof FondDef>,
      { error }: typeof Messages.FondMessage.cases.CatalogFailed.Type,
    ) => $.evolve({ catalogStatus: 'error', catalogError: error }),

    RequestedSeed: ($: Update<typeof FondDef>) => {
      if ($.model.seeding) {
        return $.model;
      }
      return $.evolve({ seeding: true, seedError: null }).run(
        SeedHousehold.make({ spaceId: SPACE_ID, catalog: $.model.catalog }),
      );
    },

    SeedFinished: (
      $: Update<typeof FondDef>,
      { error }: typeof Messages.FondMessage.cases.SeedFinished.Type,
    ) => $.evolve({ seeding: false, seedError: error }),

    ToggledCheckinHabit: (
      $: Update<typeof FondDef>,
      { field, value }: typeof Messages.FondMessage.cases.ToggledCheckinHabit.Type,
    ) => {
      const snapshot = readCheckinSnapshot($.queries, $.model.activeProfileId);
      return $.run(
        FondMutations.RunFondMutation.make({
          action: UpdateHelpers.buildHabitCheckinAction(SPACE_ID, snapshot, $.model, field, value),
        }),
      );
    },

    UpdatedWeightDraft: (
      $: Update<typeof FondDef>,
      { value }: typeof Messages.FondMessage.cases.UpdatedWeightDraft.Type,
    ) => $.evolve({ weightDraft: value }),

    UpdatedStepsDraft: (
      $: Update<typeof FondDef>,
      { value }: typeof Messages.FondMessage.cases.UpdatedStepsDraft.Type,
    ) => $.evolve({ stepsDraft: value }),

    SavedCheckinForm: ($: Update<typeof FondDef>) => {
      const snapshot = readCheckinSnapshot($.queries, $.model.activeProfileId);
      return $.run(
        FondMutations.RunFondMutation.make({
          action: UpdateHelpers.buildSavedCheckinAction(SPACE_ID, snapshot, $.model),
        }),
      );
    },

    CastMealVote: (
      $: Update<typeof FondDef>,
      { recipeId, vote }: typeof Messages.FondMessage.cases.CastMealVote.Type,
    ) => {
      const { profileId, weekOf } = readCheckinSnapshot($.queries, $.model.activeProfileId);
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

    ToggledAddMember: (
      $: Update<typeof FondDef>,
      { open }: typeof Messages.FondMessage.cases.ToggledAddMember.Type,
    ) => $.evolve({ addingMember: open, memberFormError: null }),

    UpdatedNewMemberName: (
      $: Update<typeof FondDef>,
      { value }: typeof Messages.FondMessage.cases.UpdatedNewMemberName.Type,
    ) => $.evolve({ newMemberName: value, memberFormError: null }),

    UpdatedNewMemberKcal: (
      $: Update<typeof FondDef>,
      { value }: typeof Messages.FondMessage.cases.UpdatedNewMemberKcal.Type,
    ) => $.evolve({ newMemberKcal: value }),

    UpdatedNewMemberProtein: (
      $: Update<typeof FondDef>,
      { value }: typeof Messages.FondMessage.cases.UpdatedNewMemberProtein.Type,
    ) => $.evolve({ newMemberProtein: value }),

    UpdatedNewMemberProgram: (
      $: Update<typeof FondDef>,
      { value }: typeof Messages.FondMessage.cases.UpdatedNewMemberProgram.Type,
    ) => $.evolve({ newMemberProgramId: value }),

    SubmittedNewMember: ($: Update<typeof FondDef>) => {
      const name = $.model.newMemberName.trim();
      if (!name) {
        return $.evolve({ memberFormError: 'Enter a member name to add a profile.' });
      }
      const { profiles } = readCheckinSnapshot($.queries, $.model.activeProfileId);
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
  },
};

export const fondLayers = Layer.mergeAll(
  FondQueriesLayer,
  PantryItemsQuery.layer,
  ProfilesQuery.layer,
  CheckinsQuery.layer,
  MealVotesQuery.layer,
  TodayClockQuery.layer,
  LastRejection.layer,
  LoadCatalog.layer,
  LoadFondGroups.layer,
  SeedHousehold.layer,
  AddPantryLines.layer,
  FondMutations.RunFondMutation.layer,
);
