import * as AccountCommands from '@features/fond/model/account-commands';
import { AddPantryLines } from '@features/fond/model/add-pantry-lines';
import * as AddShopping from '@features/fond/model/add-shopping-lines';
import { CheckinsQuery } from '@features/fond/model/checkins-query';
import * as Messages from '@features/fond/model/fond-messages';
import * as FondMutations from '@features/fond/model/fond-mutations';
import * as UpdateHelpers from '@features/fond/model/fond-update-helpers';
import { LoadAccountInfo } from '@features/fond/model/load-account-info';
import { LoadCatalog } from '@features/fond/model/load-catalog';
import { LoadFondGroups } from '@features/fond/model/load-fond-groups';
import { MealLogsQuery } from '@features/fond/model/meal-logs-query';
import { MealVotesQuery } from '@features/fond/model/meal-votes-query';
import { MoveCheckedToPantry } from '@features/fond/model/move-checked-to-pantry';
import { PantryItemsQuery } from '@features/fond/model/pantry-items-query';
import { ProfilesQuery } from '@features/fond/model/profiles-query';
import { SeedHousehold } from '@features/fond/model/seed-household';
import { ShoppingListQuery } from '@features/fond/model/shopping-list-query';
import * as TodayClock from '@features/fond/model/today-clock-query';
import * as Access from '@repo/access/contract/access';
import type { Update } from '@repo/application/ui/update';
import { FondQueriesLayer } from '@repo/fond/ui/queries';
import { LastRejection } from '@repo/sync/ui/last-rejection';
import { Array, Layer, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

const SPACE_ID = Access.generalSpaceId;
const mutate = (action: typeof FondMutations.FondMutationAction.Type) =>
  FondMutations.RunFondMutation.make({ action });

export const FondSection = Schema.Literals(['today', 'pantry', 'meals', 'train', 'account']);
export type FondSectionType = typeof FondSection.Type;

export const FondEvents = UiSchema.TaggedEnum({
  RequestedSignIn: {},
  SelectedProfile: { profileId: Schema.String },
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
    clock: { query: TodayClock.TodayClockQuery, args: () => ({}) },
    rejection: { query: LastRejection, args: () => ({}) },
  },
};

const FondDef = Component.define(fondDefinition);
type FondUpdate = Update<typeof FondDef>;
type FondQueries = Component.Helper<typeof FondDef>['queries'];
type Msg = typeof Messages.FondMessage.cases;

export function fondContent(model: Messages.FondModelType, queries: FondQueries) {
  return UpdateHelpers.deriveFondContent(model, queries);
}

export const fondLogic = {
  init: FondDef.init(($) =>
    $.set({
      ...Messages.initialFondModel,
      pantryTab: $.props.initialPantryTab ?? 'stock',
      activeProfileId: $.props.activeProfileId ?? '',
    })
      .run(LoadFondGroups.make({ spaceId: SPACE_ID }))
      .run(LoadCatalog.make({}))
      .run(LoadAccountInfo.make({})),
  ),

  subscriptions: FondDef.subscriptions(({ props }) => {
    const tab = props.initialPantryTab;
    const profileId = props.activeProfileId;
    return [
      tab !== undefined &&
        Subscription.make('fond-initial-pantry-tab', tab, () =>
          Stream.make(Messages.FondMessage.SelectedPantryTab({ tab })),
        ),
      profileId !== undefined &&
        Subscription.make('fond-active-profile', profileId, () =>
          Stream.make(Messages.FondMessage.SyncedActiveProfile({ profileId })),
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
      const snapshot = UpdateHelpers.readCheckinSnapshot(
        $.queries,
        $.model.activeProfileId,
        UpdateHelpers.readSignedInHint($.model),
      );
      return $.run(mutate(UpdateHelpers.buildHabitCheckinAction(SPACE_ID, snapshot, field, value)));
    },
    UpdatedWeightDraft: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ weightDraft: value, biometricsError: null, biometricsSaved: null }),
    UpdatedStepsDraft: ($: FondUpdate, { value }: { readonly value: string }) =>
      $.evolve({ stepsDraft: value, biometricsError: null, biometricsSaved: null }),
    SavedCheckinForm: ($: FondUpdate) => {
      const snapshot = UpdateHelpers.readCheckinSnapshot(
        $.queries,
        $.model.activeProfileId,
        UpdateHelpers.readSignedInHint($.model),
      );
      const parsed = UpdateHelpers.parseBiometricsSubmission(SPACE_ID, snapshot, $.model);
      if (!parsed.ok) {
        return $.evolve({ biometricsError: parsed.error, biometricsSaved: null });
      }
      return $.evolve({
        weightDraft: null,
        stepsDraft: null,
        biometricsError: null,
        biometricsSaved: parsed.savedMessage,
      }).run(mutate(parsed.action));
    },
    CastMealVote: ($: FondUpdate, { recipeId, vote }: Msg['CastMealVote']['Type']) => {
      const snapshot = UpdateHelpers.readCheckinSnapshot(
        $.queries,
        $.model.activeProfileId,
        UpdateHelpers.readSignedInHint($.model),
      );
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
    AccountLoaded: ($: FondUpdate, { user, household }: Msg['AccountLoaded']['Type']) =>
      $.evolve({ accountLoading: false, accountUser: user, householdInfo: household }),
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
  TodayClock.TodayClockQuery.layer,
  LastRejection.layer,
  LoadCatalog.layer,
  LoadFondGroups.layer,
  LoadAccountInfo.layer,
  AccountCommands.RunAccountAction.layer,
  SeedHousehold.layer,
  AddPantryLines.layer,
  AddShopping.AddShoppingLines.layer,
  MoveCheckedToPantry.layer,
  FondMutations.RunFondMutation.layer,
);
