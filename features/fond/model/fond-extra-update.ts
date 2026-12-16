import * as AccountHandlers from '@features/fond/model/account-handlers';
import * as AddShopping from '@features/fond/model/add-shopping-lines';
import * as FondDefMod from '@features/fond/model/fond-def';
import type { FondUpdate } from '@features/fond/model/fond-def';
import type * as Messages from '@features/fond/model/fond-messages';
import * as FondMutations from '@features/fond/model/fond-mutations';
import * as UpdateHelpers from '@features/fond/model/fond-update-helpers';
import * as HealthCommands from '@features/fond/model/health-commands';
import * as MealsPantryHandlers from '@features/fond/model/meals-pantry-handlers';
import * as TodayHandlers from '@features/fond/model/today-handlers';
import { AsyncResult } from 'effect/reactivity';

const mutate = (action: typeof FondMutations.FondMutationAction.Type) =>
  FondMutations.RunFondMutation.make({ action });
const healthCmd = (action: typeof HealthCommands.HealthCommandAction.Type) =>
  HealthCommands.RunHealthAction.make({ action });

type Msg = typeof Messages.FondMessage.cases;

function formatHealthSyncBanner(payload: Msg['HealthSyncFinished']['Type']): string | null {
  if (payload.error !== null) {
    return null;
  }
  if (payload.syncedDays > 0) {
    return `Synced ${payload.syncedDays} day(s) privately from Apple Health.`;
  }
  return payload.authorized ? 'Apple Health is connected and up to date.' : null;
}

export const extraFondUpdateHandlers = {
  SelectedDate: ($: FondUpdate, { date }: { readonly date: string }) =>
    $.evolve({
      selectedDate: date,
      weightDraft: null,
      stepsDraft: null,
      vitalsSleepDraft: null,
      vitalsWaterDraft: null,
      biometricsError: null,
      biometricsSaved: null,
    }),
  RequestedSection: ($: FondUpdate, { section }: Msg['RequestedSection']['Type']) =>
    $.emit(FondDefMod.FondEvents.RequestedSection({ section })),
  OpenedVitalsModal: ($: FondUpdate) =>
    $.evolve({
      vitalsModalOpen: true,
      weightDraft: null,
      stepsDraft: null,
      vitalsSleepDraft: null,
      vitalsWaterDraft: null,
      biometricsError: null,
    }),
  ClosedVitalsModal: ($: FondUpdate) => $.evolve({ vitalsModalOpen: false, biometricsError: null }),
  UpdatedVitalsDraft: ($: FondUpdate, { field, value }: Msg['UpdatedVitalsDraft']['Type']) =>
    $.evolve({
      ...(field === 'sleep' ? { vitalsSleepDraft: value } : { vitalsWaterDraft: value }),
      biometricsError: null,
      biometricsSaved: null,
    }),
  AddedWaterOz: ($: FondUpdate, { deltaOz }: { readonly deltaOz: number }) => {
    const ctx = TodayHandlers.readDayVitalsContext($.model, $.queries);
    if (!ctx.userId) {
      return $.evolve({
        biometricsError: 'Sign in to save private hydration logs.',
        biometricsSaved: null,
      });
    }
    const nextOz = Math.max(0, Math.round(((ctx.resolved.waterOz ?? 0) + deltaOz) * 10) / 10);
    const nextState = $.evolve({
      biometricsError: null,
      biometricsSaved: `Added ${deltaOz} oz water.`,
    }).run(
      mutate(TodayHandlers.buildPersonalVitalsPayload(ctx, { waterOz: nextOz, source: 'manual' })),
    );
    return $.model.healthAvailable
      ? nextState.run(healthCmd({ kind: 'write-water', fluidOz: deltaOz }))
      : nextState;
  },
  RequestedHealthSync: ($: FondUpdate, { requestAccess }: { readonly requestAccess: boolean }) => {
    if ($.model.syncingHealth) {
      return $.model;
    }
    const userId = TodayHandlers.readSignedInUserId($.model) ?? '';
    return $.evolve({
      syncingHealth: true,
      healthSyncError: null,
      healthSyncBanner: null,
    }).run(healthCmd({ kind: 'sync-health', userId, requestAccess, days: 7 }));
  },
  HealthSyncFinished: ($: FondUpdate, payload: Msg['HealthSyncFinished']['Type']) =>
    $.evolve({
      syncingHealth: false,
      healthAvailable: payload.available,
      healthAuthorized: payload.authorized,
      healthStatusLabel: payload.status,
      healthSyncError: payload.error,
      healthSyncBanner: formatHealthSyncBanner(payload),
    }),
  HealthPreferencesApplied: ($: FondUpdate) => $.model,
  SelectedAppearance: ($: FondUpdate, { mode }: Msg['SelectedAppearance']['Type']) =>
    $.evolve({ appearance: mode }).run(healthCmd({ kind: 'apply-appearance', mode })),
  SelectedWeightUnit: ($: FondUpdate, { unit }: Msg['SelectedWeightUnit']['Type']) =>
    $.evolve({ weightUnit: unit, weightDraft: null }).run(
      healthCmd({ kind: 'save-weight-unit', unit }),
    ),
  ClickedShareInvite: ($: FondUpdate, { inviteCode }: { readonly inviteCode: string }) =>
    $.run(healthCmd({ kind: 'share-invite', inviteCode })),
  ShareInviteFinished: ($: FondUpdate, { message }: { readonly message: string }) =>
    $.evolve({ shareBanner: message }),
  OpenedEditMeal: ($: FondUpdate, { id }: { readonly id: string }) => {
    const draft = TodayHandlers.openedEditMealDraft($.queries, id);
    return draft ? $.evolve({ mealEditor: draft }) : $.model;
  },
  ClosedEditMeal: ($: FondUpdate) => $.evolve({ mealEditor: null }),
  UpdatedMealSlot: ($: FondUpdate, { slot }: Msg['UpdatedMealSlot']['Type']) =>
    $.model.mealEditor
      ? $.evolve({ mealEditor: { ...$.model.mealEditor, slot, error: null } })
      : $.model,
  UpdatedMealDraft: ($: FondUpdate, { field, value }: Msg['UpdatedMealDraft']['Type']) =>
    $.model.mealEditor
      ? $.evolve({ mealEditor: { ...$.model.mealEditor, [field]: value, error: null } })
      : $.model,
  SavedEditMeal: ($: FondUpdate) => {
    const result = TodayHandlers.validateEditMealSubmission($.model.mealEditor);
    if (!result) {
      return $.model;
    }
    if (!result.ok) {
      return $.model.mealEditor
        ? $.evolve({ mealEditor: { ...$.model.mealEditor, error: result.error } })
        : $.model;
    }
    return $.evolve({ mealEditor: null }).run(mutate(result.action));
  },
  RepeatedMealLog: ($: FondUpdate, { id }: { readonly id: string }) => {
    const meals = AsyncResult.isSuccess($.queries.mealLogs) ? $.queries.mealLogs.value : [];
    const meal = meals.find((entry) => entry.id === id);
    if (!meal) {
      return $.model;
    }
    const selectedDate = TodayHandlers.readSelectedDate($.model, $.queries);
    return $.evolve({
      biometricsSaved: `Logged "${meal.title}" again.`,
      biometricsError: null,
    }).run(
      mutate({
        kind: 'log-meal',
        spaceId: FondDefMod.SPACE_ID,
        profileId: meal.profileId,
        date: selectedDate,
        mealSlot: meal.mealSlot,
        title: meal.title,
        notes: meal.notes,
        kcal: meal.kcal,
        proteinG: meal.proteinG,
        carbsG: meal.carbsG,
        fatG: meal.fatG,
        source: meal.source,
      }),
    );
  },
  OpenedProfileEditor: ($: FondUpdate, { profileId }: { readonly profileId: string }) => {
    const draft = AccountHandlers.openedProfileEditorDraft($.queries.profiles, profileId);
    return draft ? $.evolve({ profileEditor: draft }) : $.model;
  },
  ClosedProfileEditor: ($: FondUpdate) => $.evolve({ profileEditor: null }),
  UpdatedProfilePhase: ($: FondUpdate, { phase }: Msg['UpdatedProfilePhase']['Type']) =>
    $.model.profileEditor
      ? $.evolve({ profileEditor: { ...$.model.profileEditor, phase, error: null } })
      : $.model,
  UpdatedProfileDraft: ($: FondUpdate, { field, value }: Msg['UpdatedProfileDraft']['Type']) =>
    $.model.profileEditor
      ? $.evolve({ profileEditor: { ...$.model.profileEditor, [field]: value, error: null } })
      : $.model,
  SavedProfileEditor: ($: FondUpdate) => {
    const result = AccountHandlers.validateProfileEditorSubmission(
      FondDefMod.SPACE_ID,
      $.model.profileEditor,
      $.queries.profiles,
    );
    if (!result) {
      return $.model;
    }
    if (!result.ok) {
      return $.model.profileEditor
        ? $.evolve({ profileEditor: { ...$.model.profileEditor, error: result.error } })
        : $.model;
    }
    return $.evolve({ profileEditor: null }).run(mutate(result.action));
  },
  RemovedProfile: ($: FondUpdate, { profileId }: { readonly profileId: string }) =>
    $.evolve({ profileEditor: null }).run(mutate({ kind: 'delete-profile', id: profileId })),

  UpdatedMealsSearch: ($: FondUpdate, { value }: { readonly value: string }) =>
    $.evolve({ mealsUi: { ...$.model.mealsUi, search: value, feedback: null } }),
  SelectedMealsFilter: ($: FondUpdate, { filter }: Msg['SelectedMealsFilter']['Type']) =>
    $.evolve({ mealsUi: { ...$.model.mealsUi, filter, feedback: null } }),
  ToggledHideAvoids: ($: FondUpdate) =>
    $.evolve({
      mealsUi: { ...$.model.mealsUi, hideAvoids: !$.model.mealsUi.hideAvoids, feedback: null },
    }),
  OpenedRecipeSheet: ($: FondUpdate, { recipeId }: { readonly recipeId: string }) => {
    const recipe = $.model.catalog.recipes.find((entry) => entry.id === recipeId);
    const servings = Math.max(recipe?.servings ?? 2, 1);
    return $.evolve({
      recipeSheet: { recipeId, servings },
      mealsUi: { ...$.model.mealsUi, feedback: null },
    });
  },
  ClosedRecipeSheet: ($: FondUpdate) => $.evolve({ recipeSheet: null }),
  AdjustedRecipeServings: ($: FondUpdate, { delta }: { readonly delta: number }) =>
    $.model.recipeSheet
      ? $.evolve({
          recipeSheet: {
            ...$.model.recipeSheet,
            servings: Math.max(1, Math.min(12, $.model.recipeSheet.servings + delta)),
          },
        })
      : $.model,
  AssignedMealPlanDay: (
    $: FondUpdate,
    { recipeId, dayKey, servings }: Msg['AssignedMealPlanDay']['Type'],
  ) => {
    const snapshot = UpdateHelpers.readCheckinSnapshot(
      $.queries,
      $.model.activeProfileId,
      UpdateHelpers.readSignedInHint($.model),
    );
    const recipeName = $.model.catalog.recipes.find((r) => r.id === recipeId)?.name ?? 'Recipe';
    return $.evolve({
      mealsUi: { ...$.model.mealsUi, feedback: `Planned ${recipeName} for dinner.` },
    }).run(
      mutate({
        kind: 'assign-meal-plan-slot',
        id: `${FondDefMod.SPACE_ID}:${snapshot.weekOf}:${dayKey}:dinner`,
        spaceId: FondDefMod.SPACE_ID,
        weekOf: snapshot.weekOf,
        dayKey,
        mealSlot: 'dinner',
        recipeId,
        servings: Math.max(servings, 1),
        assignedBy: snapshot.profileId,
      }),
    );
  },
  ClearedMealPlanDay: ($: FondUpdate, { id }: { readonly id: string }) =>
    $.evolve({ mealsUi: { ...$.model.mealsUi, feedback: 'Removed dinner plan slot.' } }).run(
      mutate({ kind: 'clear-meal-plan-slot', id }),
    ),
  AddedRecipeMissingToShopping: (
    $: FondUpdate,
    { recipeId, servings }: Msg['AddedRecipeMissingToShopping']['Type'],
  ) => {
    const pantry = AsyncResult.isSuccess($.queries.pantry) ? $.queries.pantry.value : [];
    const built = MealsPantryHandlers.buildMissingIngredientsRawText(
      $.model.catalog,
      pantry,
      recipeId,
      servings,
    );
    if (!built || !built.rawText) {
      return $.evolve({
        mealsUi: {
          ...$.model.mealsUi,
          feedback: 'You already have all required ingredients in stock.',
        },
      });
    }
    const { profileId } = UpdateHelpers.readCheckinSnapshot(
      $.queries,
      $.model.activeProfileId,
      UpdateHelpers.readSignedInHint($.model),
    );
    const existingOpenNames = UpdateHelpers.readOpenShoppingNames($.queries);
    return $.evolve({
      mealsUi: {
        ...$.model.mealsUi,
        feedback: `Added missing ingredients for ${built.recipeName} to Shopping list.`,
      },
    }).run(
      AddShopping.AddShoppingLines.make({
        spaceId: FondDefMod.SPACE_ID,
        rawText: built.rawText,
        addedBy: profileId,
        existingOpenNames,
      }),
    );
  },
  LoggedCookedRecipe: ($: FondUpdate, { recipeId }: { readonly recipeId: string }) => {
    const built = MealsPantryHandlers.buildLoggedCookedRecipe(
      FondDefMod.SPACE_ID,
      $.model,
      $.queries,
      recipeId,
    );
    if (!built) {
      return $.model;
    }
    const next = $.evolve({
      recipeSheet: null,
      mealsUi: {
        ...$.model.mealsUi,
        feedback: `Logged 1 portion of ${built.recipe.name} (${built.macros.kcal} kcal · ${built.macros.protein}g P) to Today.`,
      },
    }).run(mutate(built.action));
    return $.model.healthAuthorized
      ? next.run(
          healthCmd({
            kind: 'write-meal',
            title: built.recipe.name,
            kcal: built.macros.kcal,
            proteinG: built.macros.protein,
            carbsG: built.macros.carbs,
            fatG: built.macros.fat,
          }),
        )
      : next;
  },

  UpdatedPantrySearch: ($: FondUpdate, { value }: { readonly value: string }) =>
    $.evolve({ pantryUi: { ...$.model.pantryUi, search: value } }),
  SelectedPantryStockFilter: (
    $: FondUpdate,
    { filter }: Msg['SelectedPantryStockFilter']['Type'],
  ) => $.evolve({ pantryUi: { ...$.model.pantryUi, stockFilter: filter } }),
  ToggledPantryBulk: ($: FondUpdate) =>
    $.evolve({ pantryUi: { ...$.model.pantryUi, bulkOpen: !$.model.pantryUi.bulkOpen } }),
  QuickAddPantryToShopping: (
    $: FondUpdate,
    { name, unit, amount }: Msg['QuickAddPantryToShopping']['Type'],
  ) => {
    const { profileId } = UpdateHelpers.readCheckinSnapshot(
      $.queries,
      $.model.activeProfileId,
      UpdateHelpers.readSignedInHint($.model),
    );
    const existingOpenNames = UpdateHelpers.readOpenShoppingNames($.queries);
    const qtyPrefix = amount > 0 && unit ? `${amount} ${unit} ` : '';
    return $.evolve({ shoppingError: null }).run(
      AddShopping.AddShoppingLines.make({
        spaceId: FondDefMod.SPACE_ID,
        rawText: `${qtyPrefix}${name}`,
        addedBy: profileId,
        existingOpenNames,
      }),
    );
  },
  OpenedPantryEditor: ($: FondUpdate, { id }: { readonly id: string }) => {
    const draft = MealsPantryHandlers.openPantryEditorDraft($.queries, id);
    return draft ? $.evolve({ pantryEditor: draft }) : $.model;
  },
  ClosedPantryEditor: ($: FondUpdate) => $.evolve({ pantryEditor: null }),
  UpdatedPantryEditorField: (
    $: FondUpdate,
    { field, value }: Msg['UpdatedPantryEditorField']['Type'],
  ) =>
    $.model.pantryEditor
      ? $.evolve({ pantryEditor: { ...$.model.pantryEditor, [field]: value, error: null } })
      : $.model,
  UpdatedPantryEditorStorage: (
    $: FondUpdate,
    { storage }: Msg['UpdatedPantryEditorStorage']['Type'],
  ) =>
    $.model.pantryEditor
      ? $.evolve({ pantryEditor: { ...$.model.pantryEditor, storage, error: null } })
      : $.model,
  UpdatedPantryEditorLevel: ($: FondUpdate, { level }: Msg['UpdatedPantryEditorLevel']['Type']) =>
    $.model.pantryEditor
      ? $.evolve({ pantryEditor: { ...$.model.pantryEditor, level, error: null } })
      : $.model,
  SavedPantryEditor: ($: FondUpdate) => {
    const validated = MealsPantryHandlers.validatePantryEditor($.model.pantryEditor);
    if (!validated) {
      return $.model;
    }
    if (!validated.ok) {
      return $.model.pantryEditor
        ? $.evolve({ pantryEditor: { ...$.model.pantryEditor, error: validated.error } })
        : $.model;
    }
    return $.evolve({ pantryEditor: null }).run(mutate(validated.action));
  },

  OpenedShoppingEditor: ($: FondUpdate, { id }: { readonly id: string }) => {
    const draft = MealsPantryHandlers.openShoppingEditorDraft($.queries, id);
    return draft ? $.evolve({ shoppingEditor: draft }) : $.model;
  },
  ClosedShoppingEditor: ($: FondUpdate) => $.evolve({ shoppingEditor: null }),
  UpdatedShoppingEditorField: (
    $: FondUpdate,
    { field, value }: Msg['UpdatedShoppingEditorField']['Type'],
  ) =>
    $.model.shoppingEditor
      ? $.evolve({ shoppingEditor: { ...$.model.shoppingEditor, [field]: value, error: null } })
      : $.model,
  UpdatedShoppingEditorAisle: (
    $: FondUpdate,
    { aisle }: Msg['UpdatedShoppingEditorAisle']['Type'],
  ) =>
    $.model.shoppingEditor
      ? $.evolve({ shoppingEditor: { ...$.model.shoppingEditor, aisle, error: null } })
      : $.model,
  SavedShoppingEditor: ($: FondUpdate) => {
    const validated = MealsPantryHandlers.validateShoppingEditor($.model.shoppingEditor);
    if (!validated) {
      return $.model;
    }
    if (!validated.ok) {
      return $.model.shoppingEditor
        ? $.evolve({ shoppingEditor: { ...$.model.shoppingEditor, error: validated.error } })
        : $.model;
    }
    return $.evolve({ shoppingEditor: null }).run(mutate(validated.action));
  },
  AddedPlannedMissingToShopping: ($: FondUpdate) => {
    const pantry = AsyncResult.isSuccess($.queries.pantry) ? $.queries.pantry.value : [];
    const mealPlan = AsyncResult.isSuccess($.queries.mealPlan) ? $.queries.mealPlan.value : [];
    const mealVotes = AsyncResult.isSuccess($.queries.mealVotes) ? $.queries.mealVotes.value : [];
    const { weekOf, profileId } = UpdateHelpers.readCheckinSnapshot(
      $.queries,
      $.model.activeProfileId,
      UpdateHelpers.readSignedInHint($.model),
    );
    const rawText = MealsPantryHandlers.buildPlannedMissingRawText(
      $.model.catalog,
      pantry,
      mealPlan,
      mealVotes,
      weekOf,
    );
    if (!rawText) {
      return $.evolve({
        shoppingError: null,
        shoppingBanner: 'Assign a dinner or vote on recipes in Meals to pull missing items.',
      });
    }
    const existingOpenNames = UpdateHelpers.readOpenShoppingNames($.queries);
    return $.evolve({ addingShopping: true, shoppingError: null, shoppingBanner: null }).run(
      AddShopping.AddShoppingLines.make({
        spaceId: FondDefMod.SPACE_ID,
        rawText,
        addedBy: profileId,
        existingOpenNames,
      }),
    );
  },
};
