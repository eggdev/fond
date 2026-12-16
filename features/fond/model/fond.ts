import * as AccountCommands from '@features/fond/model/account-commands';
import { AddPantryLines } from '@features/fond/model/add-pantry-lines';
import * as AddShopping from '@features/fond/model/add-shopping-lines';
import { CheckinsQuery } from '@features/fond/model/checkins-query';
import * as FondDefMod from '@features/fond/model/fond-def';
import type { FondUpdate } from '@features/fond/model/fond-def';
import * as ExtraUpdate from '@features/fond/model/fond-extra-update';
import * as Messages from '@features/fond/model/fond-messages';
import * as FondMutations from '@features/fond/model/fond-mutations';
import * as TrainUpdate from '@features/fond/model/fond-train-update';
import * as UpdateHelpers from '@features/fond/model/fond-update-helpers';
import * as HealthCommands from '@features/fond/model/health-commands';
import { LoadAccountInfo } from '@features/fond/model/load-account-info';
import { LoadCatalog } from '@features/fond/model/load-catalog';
import { LoadFondGroups } from '@features/fond/model/load-fond-groups';
import { MealLogsQuery } from '@features/fond/model/meal-logs-query';
import { MealPlanQuery } from '@features/fond/model/meal-plan-query';
import { MealVotesQuery } from '@features/fond/model/meal-votes-query';
import * as MealsPantryHandlers from '@features/fond/model/meals-pantry-handlers';
import { MoveCheckedToPantry } from '@features/fond/model/move-checked-to-pantry';
import { PantryItemsQuery } from '@features/fond/model/pantry-items-query';
import { PersonalVitalsQuery } from '@features/fond/model/personal-vitals-query';
import { PersonalWorkoutsQuery } from '@features/fond/model/personal-workouts-query';
import { ProfilesQuery } from '@features/fond/model/profiles-query';
import { SeedHousehold } from '@features/fond/model/seed-household';
import { ShoppingListQuery } from '@features/fond/model/shopping-list-query';
import * as TodayClock from '@features/fond/model/today-clock-query';
import * as TodayHandlers from '@features/fond/model/today-handlers';
import * as Bridge from '@repo/fond/ui/health-bridge';
import { FondQueriesLayer } from '@repo/fond/ui/queries';
import { LastRejection } from '@repo/sync/ui/last-rejection';
import { Array, Layer, Option, Schedule, Stream } from 'effect';
import type { Component } from 'effect/ui';
import { Subscription } from 'effect/ui';

const { SPACE_ID } = FondDefMod;
const mutate = (action: typeof FondMutations.FondMutationAction.Type) =>
  FondMutations.RunFondMutation.make({ action });
const healthCmd = (action: typeof HealthCommands.HealthCommandAction.Type) =>
  HealthCommands.RunHealthAction.make({ action });

export const { FondSection, FondEvents, fondDefinition, FondDef } = FondDefMod;
export type FondSectionType = FondDefMod.FondSectionType;
type FondQueries = Component.Helper<typeof FondDef>['queries'];
type Msg = typeof Messages.FondMessage.cases;

export function fondContent(model: Messages.FondModelType, queries: FondQueries) {
  return UpdateHelpers.deriveFondContent(model, queries);
}

type FondCommandR =
  | LoadFondGroups
  | LoadCatalog
  | LoadAccountInfo
  | SeedHousehold
  | AddPantryLines
  | AddShopping.AddShoppingLines
  | MoveCheckedToPantry
  | FondMutations.RunFondMutation
  | AccountCommands.RunAccountAction
  | HealthCommands.RunHealthAction;

type FondEventsType = typeof FondEvents.Type;
type FondPropsType = typeof FondDefMod.fondDefinition.props.Type;

export type FondLogicType = {
  readonly init: (
    $: Component.Init<
      Messages.FondModelType,
      Messages.FondMessageType,
      FondEventsType,
      FondPropsType
    >,
  ) =>
    | Messages.FondModelType
    | Component.InitStep<
        Messages.FondModelType,
        Messages.FondMessageType,
        FondEventsType,
        FondCommandR
      >;
  readonly subscriptions: ReturnType<
    typeof FondDef.subscriptions<Subscription.Subscription<Messages.FondMessageType, never>>
  >;
  readonly update: {
    readonly [K in Messages.FondMessageType['_tag']]: (
      $: FondUpdate,
      payload: Extract<Messages.FondMessageType, { readonly _tag: K }>,
    ) =>
      | Messages.FondModelType
      | Component.Step<
          Messages.FondModelType,
          Messages.FondMessageType,
          FondEventsType,
          FondCommandR,
          FondQueries
        >;
  };
};

export const fondLogic: FondLogicType = {
  init: FondDef.init(($) => {
    const health = Bridge.readHealthStatus();
    const appearance = Bridge.readSavedAppearance();
    const weightUnit = Bridge.readSavedWeightUnit();
    return $.set({
      ...Messages.initialFondModel,
      pantryTab: $.props.initialPantryTab ?? 'stock',
      activeProfileId: $.props.activeProfileId ?? '',
      appearance,
      weightUnit,
      healthAvailable: health.available,
      healthAuthorized: health.authorized,
      healthStatusLabel: health.status,
    })
      .run(LoadFondGroups.make({ spaceId: SPACE_ID }))
      .run(LoadCatalog.make({}))
      .run(LoadAccountInfo.make({}));
  }),

  subscriptions: FondDef.subscriptions(({ props, model }) => {
    const tab = props.initialPantryTab;
    const profileId = props.activeProfileId;
    const restActive =
      model.workoutRunner !== null &&
      model.workoutRunner.restRunning &&
      model.workoutRunner.restSecondsLeft > 0;
    return [
      tab !== undefined &&
        Subscription.make('fond-initial-pantry-tab', tab, () =>
          Stream.make(Messages.FondMessage.SelectedPantryTab({ tab })),
        ),
      profileId !== undefined &&
        Subscription.make('fond-active-profile', profileId, () =>
          Stream.make(Messages.FondMessage.SyncedActiveProfile({ profileId })),
        ),
      restActive &&
        Subscription.make('fond-workout-rest-timer', restActive, () =>
          Stream.fromSchedule(Schedule.spaced('1 second')).pipe(
            Stream.map(() => Messages.FondMessage.TickedWorkoutRestTimer()),
          ),
        ),
    ];
  }),

  update: {
    SelectedProfile: ($: FondUpdate, { profileId }: { readonly profileId: string }) =>
      $.evolve({
        activeProfileId: profileId,
        weightDraft: null,
        stepsDraft: null,
        biometricsError: null,
        biometricsSaved: null,
      }).emit(FondEvents.SelectedProfile({ profileId })),
    SyncedActiveProfile: ($: FondUpdate, { profileId }: { readonly profileId: string }) =>
      profileId === $.model.activeProfileId
        ? $.model
        : $.evolve({
            activeProfileId: profileId,
            weightDraft: null,
            stepsDraft: null,
            biometricsError: null,
            biometricsSaved: null,
          }),
    SelectedZone: ($: FondUpdate, { zone }: { readonly zone: Messages.PantryZoneFilter }) =>
      $.evolve({ zoneFilter: zone }),
    SelectedPantryTab: ($: FondUpdate, { tab }: { readonly tab: Messages.PantryTabType }) =>
      $.evolve({ pantryTab: tab, shoppingError: null, shoppingBanner: null }),
    UpdatedCaptureText: ($: FondUpdate, { text }: { readonly text: string }) =>
      $.evolve({ captureText: text, pantryAddError: null }),
    SubmittedPantryLines: ($: FondUpdate) => {
      const rawText = $.model.captureText.trim();
      if (!rawText || $.model.addingPantry) {
        return $.model;
      }
      const { profileId } = UpdateHelpers.readCheckinSnapshot(
        $.queries,
        $.model.activeProfileId,
        UpdateHelpers.readSignedInHint($.model),
      );
      return $.evolve({ addingPantry: true, pantryAddError: null }).run(
        AddPantryLines.make({
          spaceId: SPACE_ID,
          rawText,
          addedBy: profileId,
          catalog: $.model.catalog,
        }),
      );
    },
    PantryAddFinished: ($: FondUpdate, { addedCount, error }: Msg['PantryAddFinished']['Type']) =>
      $.evolve(UpdateHelpers.pantryAddFinishedPatch($.model, addedCount, error)),
    ConfirmedPantryMatch: (
      $: FondUpdate,
      { id, suggestedItemId, suggestedName }: Msg['ConfirmedPantryMatch']['Type'],
    ) =>
      $.run(
        mutate({ kind: 'confirm-match', id, itemId: suggestedItemId, displayName: suggestedName }),
      ),
    KeptCustomPantryItem: ($: FondUpdate, { id }: { readonly id: string }) =>
      $.run(mutate({ kind: 'keep-custom', id })),
    SetPantryLevel: ($: FondUpdate, { id, level }: Msg['SetPantryLevel']['Type']) =>
      $.run(mutate({ kind: 'set-level', id, level })),
    RemovedPantryItem: ($: FondUpdate, { id }: { readonly id: string }) =>
      $.evolve({ undoBanner: UpdateHelpers.snapshotPantryForUndo($.queries, id) }).run(
        mutate({ kind: 'remove-pantry', id }),
      ),

    UpdatedShoppingDraft: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ shoppingDraft: value, shoppingError: null, shoppingBanner: null }),
    SubmittedShoppingLines: ($: FondUpdate) => {
      if ($.model.addingShopping) {
        return $.model;
      }
      const rawText = $.model.shoppingDraft.trim();
      if (!rawText) {
        return $.evolve({ shoppingError: 'Enter an item first.', shoppingBanner: null });
      }
      const { profileId } = UpdateHelpers.readCheckinSnapshot(
        $.queries,
        $.model.activeProfileId,
        UpdateHelpers.readSignedInHint($.model),
      );
      const existingOpenNames = UpdateHelpers.readOpenShoppingNames($.queries);
      return $.evolve({ addingShopping: true, shoppingError: null, shoppingBanner: null }).run(
        AddShopping.AddShoppingLines.make({
          spaceId: SPACE_ID,
          rawText,
          addedBy: profileId,
          existingOpenNames,
        }),
      );
    },
    ShoppingAddFinished: (
      $: FondUpdate,
      { addedCount, error }: Msg['ShoppingAddFinished']['Type'],
    ) => $.evolve(UpdateHelpers.shoppingAddFinishedPatch(addedCount, error)),
    ToggledShoppingItem: ($: FondUpdate, { id, checked }: Msg['ToggledShoppingItem']['Type']) =>
      $.evolve({ shoppingError: null, shoppingBanner: null }).run(
        mutate({ kind: 'toggle-shopping', id, checked }),
      ),
    RemovedShoppingItem: ($: FondUpdate, { id }: { readonly id: string }) =>
      $.evolve({
        shoppingError: null,
        shoppingBanner: null,
        undoBanner: UpdateHelpers.snapshotShoppingForUndo($.queries, id),
      }).run(mutate({ kind: 'remove-shopping', id })),
    ClickedMoveCheckedToPantry: ($: FondUpdate) => {
      if ($.model.movingShopping) {
        return $.model;
      }
      const checked = UpdateHelpers.readCheckedShoppingItems($.queries);
      if (Array.isReadonlyArrayEmpty(checked)) {
        return $.evolve({
          shoppingError: 'Check off bought items before moving them to your pantry.',
          shoppingBanner: null,
        });
      }
      const { profileId } = UpdateHelpers.readCheckinSnapshot(
        $.queries,
        $.model.activeProfileId,
        UpdateHelpers.readSignedInHint($.model),
      );
      return $.evolve({ movingShopping: true, shoppingError: null, shoppingBanner: null }).run(
        MoveCheckedToPantry.make({
          spaceId: SPACE_ID,
          addedBy: profileId,
          items: checked,
          catalog: $.model.catalog,
        }),
      );
    },
    ShoppingMoveFinished: (
      $: FondUpdate,
      { movedCount, error }: Msg['ShoppingMoveFinished']['Type'],
    ) => $.evolve(UpdateHelpers.shoppingMoveFinishedPatch(movedCount, error)),
    ClickedClearCheckedShopping: ($: FondUpdate) => {
      const ids = UpdateHelpers.readCheckedShoppingItems($.queries).map((item) => item.id);
      if (Array.isReadonlyArrayEmpty(ids)) {
        return $.model;
      }
      return $.evolve({
        shoppingError: null,
        shoppingBanner: UpdateHelpers.formatShoppingClearBanner(ids.length),
      }).run(mutate({ kind: 'clear-checked-shopping', ids }));
    },

    RequestedCatalogReload: ($: FondUpdate) =>
      $.evolve({ catalogStatus: 'loading', catalogError: null }).run(LoadCatalog.make({})),
    CatalogLoaded: ($: FondUpdate, { catalog }: Msg['CatalogLoaded']['Type']) =>
      $.evolve({ catalog, catalogStatus: 'ready', catalogError: null }),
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
    ToggledCheckinHabit: ($: FondUpdate, { field, value }: Msg['ToggledCheckinHabit']['Type']) => {
      const ctx = TodayHandlers.readDayVitalsContext($.model, $.queries);
      return $.run(mutate(TodayHandlers.buildHabitMutation(SPACE_ID, ctx, field, value)));
    },
    UpdatedWeightDraft: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ weightDraft: value, biometricsError: null, biometricsSaved: null }),
    UpdatedStepsDraft: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ stepsDraft: value, biometricsError: null, biometricsSaved: null }),
    SavedCheckinForm: ($: FondUpdate) => {
      const ctx = TodayHandlers.readDayVitalsContext($.model, $.queries);
      const parsed = TodayHandlers.validateVitalsModalSubmission(SPACE_ID, $.model, ctx);
      if (!parsed.ok) {
        return $.evolve({ biometricsError: parsed.error, biometricsSaved: null });
      }
      const next = $.evolve({
        vitalsModalOpen: false,
        weightDraft: null,
        stepsDraft: null,
        vitalsSleepDraft: null,
        vitalsWaterDraft: null,
        biometricsError: null,
        biometricsSaved: parsed.savedMessage,
      }).run(mutate(parsed.action));
      return parsed.weightChangedLb !== null && $.model.healthAuthorized
        ? next.run(healthCmd({ kind: 'write-weight', weightLb: parsed.weightChangedLb }))
        : next;
    },
    CastMealVote: ($: FondUpdate, { recipeId, vote }: Msg['CastMealVote']['Type']) => {
      const snapshot = UpdateHelpers.readCheckinSnapshot(
        $.queries,
        $.model.activeProfileId,
        UpdateHelpers.readSignedInHint($.model),
      );
      const existing = MealsPantryHandlers.findExistingVoteForProfile(
        $.queries,
        snapshot.weekOf,
        snapshot.profileId,
        recipeId,
      );
      if (existing && existing.vote === vote) {
        return $.run(mutate({ kind: 'clear-vote', id: existing.id }));
      }
      return $.run(mutate(UpdateHelpers.buildCastVoteAction(SPACE_ID, snapshot, recipeId, vote)));
    },
    DeletedMealLog: ($: FondUpdate, { id }: { readonly id: string }) =>
      $.evolve({ undoBanner: UpdateHelpers.snapshotMealForUndo($.queries, id) }).run(
        mutate({ kind: 'delete-meal', id }),
      ),
    ClickedUndo: ($: FondUpdate) => {
      const undo = $.model.undoBanner;
      if (undo === null) {
        return $.model;
      }
      if (undo.kind === 'meal-log') {
        return $.evolve({ undoBanner: null }).run(
          mutate({ kind: 'restore-meal', meal: undo.meal }),
        );
      }
      if (undo.kind === 'pantry-item') {
        return $.evolve({ undoBanner: null }).run(
          mutate({ kind: 'restore-pantry', item: undo.item }),
        );
      }
      return $.evolve({ undoBanner: null }).run(
        mutate({ kind: 'restore-shopping', item: undo.item }),
      );
    },
    DismissedUndo: ($: FondUpdate) => $.evolve({ undoBanner: null }),
    DismissedRejection: ($: FondUpdate, { reason }: { readonly reason: string }) =>
      $.evolve({ dismissedRejection: reason }),
    ToggledAddMember: ($: FondUpdate, { open }: { readonly open: boolean }) =>
      $.evolve({ addingMember: open, memberError: null, memberFormError: null }),
    UpdatedNewMemberName: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ newMemberName: value, memberError: null, memberFormError: null }),
    UpdatedNewMemberKcal: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ newMemberKcal: value, memberError: null, memberFormError: null }),
    UpdatedNewMemberProtein: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ newMemberProtein: value, memberError: null, memberFormError: null }),
    UpdatedNewMemberProgram: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ newMemberProgramId: value }),
    SubmittedNewMember: ($: FondUpdate) => {
      const error = UpdateHelpers.validateNewMemberDraft($.model);
      if (error !== null) {
        return $.evolve({ memberError: error, memberFormError: error });
      }
      const name = $.model.newMemberName.trim();
      const { profiles } = UpdateHelpers.readCheckinSnapshot(
        $.queries,
        $.model.activeProfileId,
        UpdateHelpers.readSignedInHint($.model),
      );
      const { id, action } = UpdateHelpers.buildNewMemberAction(SPACE_ID, name, $.model, profiles);
      return $.evolve({
        addingMember: false,
        activeProfileId: id,
        weightDraft: null,
        stepsDraft: null,
        biometricsError: null,
        biometricsSaved: null,
        newMemberName: '',
        memberError: null,
        memberFormError: null,
      })
        .emit(FondEvents.SelectedProfile({ profileId: id }))
        .run(mutate(action));
    },
    AccountLoaded: ($: FondUpdate, { user, household }: Msg['AccountLoaded']['Type']) => {
      const next = $.evolve({ accountLoading: false, accountUser: user, householdInfo: household });
      if (Option.isNone(user)) {
        return next;
      }
      const loaded = next.run(LoadFondGroups.make({ spaceId: SPACE_ID, userId: user.value.id }));
      return $.model.healthAuthorized
        ? loaded.run(
            healthCmd({
              kind: 'sync-health',
              userId: user.value.id,
              requestAccess: false,
              days: 7,
            }),
          )
        : loaded;
    },
    ClickedSignIn: ($: FondUpdate) => $.emit(FondEvents.RequestedSignIn()),
    ClickedSignOut: ($: FondUpdate) =>
      $.model.signingOut
        ? $.model
        : $.evolve({ signingOut: true, joinHouseholdError: null, joinHouseholdSuccess: null }).run(
            AccountCommands.RunAccountAction.make({ action: { kind: 'sign-out' } }),
          ),
    AccountSignedOut: ($: FondUpdate) => $.evolve(UpdateHelpers.ACCOUNT_SIGNED_OUT_PATCH),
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
      $.evolve(UpdateHelpers.ACCOUNT_JOIN_SUCCEEDED_PATCH)
        .run(LoadAccountInfo.make({}))
        .run(LoadFondGroups.make({ spaceId: SPACE_ID })),
    AccountJoinFailed: ($: FondUpdate, { error }: { readonly error: string }) =>
      $.evolve({ joiningHousehold: false, joinHouseholdError: error, joinHouseholdSuccess: null }),
    ...ExtraUpdate.extraFondUpdateHandlers,
    ...TrainUpdate.trainFondUpdateHandlers,
  },
};

export const fondLayers = Layer.mergeAll(
  FondQueriesLayer,
  PantryItemsQuery.layer,
  ProfilesQuery.layer,
  CheckinsQuery.layer,
  MealVotesQuery.layer,
  MealLogsQuery.layer,
  ShoppingListQuery.layer,
  MealPlanQuery.layer,
  PersonalVitalsQuery.layer,
  PersonalWorkoutsQuery.layer,
  TodayClock.TodayClockQuery.layer,
  LastRejection.layer,
  LoadCatalog.layer,
  LoadFondGroups.layer,
  LoadAccountInfo.layer,
  AccountCommands.RunAccountAction.layer,
  HealthCommands.RunHealthAction.layer,
  SeedHousehold.layer,
  AddPantryLines.layer,
  AddShopping.AddShoppingLines.layer,
  MoveCheckedToPantry.layer,
  FondMutations.RunFondMutation.layer,
);
