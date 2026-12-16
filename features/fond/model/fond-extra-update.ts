import * as AccountHandlers from '@features/fond/model/account-handlers';
import * as FondDefMod from '@features/fond/model/fond-def';
import type { FondUpdate } from '@features/fond/model/fond-def';
import type * as Messages from '@features/fond/model/fond-messages';
import * as FondMutations from '@features/fond/model/fond-mutations';
import * as HealthCommands from '@features/fond/model/health-commands';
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
};
