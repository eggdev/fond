import { LoadFondGroups } from '@features/fond/model/load-fond-groups';
import { MealLogsQuery } from '@features/fond/model/meal-logs-query';
import { ParseMealPhoto } from '@features/fond/model/parse-meal-photo';
import { ParseReceiptPhoto } from '@features/fond/model/parse-receipt-photo';
import { ProfilesQuery } from '@features/fond/model/profiles-query';
import * as QuickActionsCommands from '@features/fond/model/quick-actions-commands';
import * as Helpers from '@features/fond/model/quick-actions-helpers';
import * as Types from '@features/fond/model/quick-actions-types';
import { SaveLoggedMeal } from '@features/fond/model/save-logged-meal';
import { SaveReceiptGroceries } from '@features/fond/model/save-receipt-groceries';
import { SendAgentChat } from '@features/fond/model/send-agent-chat';
import { ShoppingListQuery } from '@features/fond/model/shopping-list-query';
import * as TodayClock from '@features/fond/model/today-clock-query';
import * as Access from '@repo/access/contract/access';
import type { Update } from '@repo/application/ui/update';
import { Array, Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const SPACE_ID = Access.generalSpaceId;
const CLOSED_PATCH = { ...Helpers.EMPTY_PHOTO, sheetMode: 'closed' as const };

export const AGENT_STARTER_PROMPTS: ReadonlyArray<string> = [
  'Plan tonight and build my shopping list',
  'What high-protein dinner can we make from our pantry?',
  'Add shaved steak, chimichurri, slaw mix, and limes to my list',
  'Log my meal or check off today’s habits',
];

export const QuickActionsEvents = UiSchema.TaggedEnum({
  RequestedAccount: {},
  RequestedShoppingList: {},
  RequestedPantry: {},
  RequestedToday: {},
});

export const quickActionsDefinition = {
  name: 'FondQuickActions',
  props: Schema.Struct({ activeProfileId: Schema.optional(Schema.String) }),
  model: Types.QuickActionsModel,
  message: Types.QuickActionsMessage,
  events: QuickActionsEvents,
  queries: {
    profiles: { query: ProfilesQuery, args: () => ({ spaceId: SPACE_ID }) },
    shoppingList: { query: ShoppingListQuery, args: () => ({ spaceId: SPACE_ID }) },
    mealLogs: { query: MealLogsQuery, args: () => ({ spaceId: SPACE_ID }) },
    clock: { query: TodayClock.TodayClockQuery, args: () => ({}) },
  },
};

const QuickActionsDef = Component.define(quickActionsDefinition);
type QuickActionsUpdate = Update<typeof QuickActionsDef>;
type QuickActionsQueries = Component.Helper<typeof QuickActionsDef>['queries'];

export function deriveQuickActionsContext(
  model: Types.QuickActionsModelType,
  queries: QuickActionsQueries,
  propProfileId?: string,
) {
  return Helpers.deriveQuickActionsContext(model, queries, propProfileId);
}

function readCtx($: QuickActionsUpdate) {
  return Helpers.deriveQuickActionsContext($.model, $.queries, $.props.activeProfileId);
}

function submitAgentChatTurn($: QuickActionsUpdate, rawText: string) {
  if ($.model.chatSending) {
    return $.model;
  }
  const turn = Helpers.buildChatTurn($.model, rawText);
  if (!turn.hasContent) {
    return $.evolve({
      chatError: 'Nothing to send yet. Enter a message or attach a photo and try again.',
    });
  }
  const { activeProfileId, todayDate } = readCtx($);
  return $.evolve(turn.patch).run(
    SendAgentChat.make({
      spaceId: SPACE_ID,
      profileId: activeProfileId,
      date: todayDate,
      messages: turn.apiMessages,
      imageBase64: $.model.photoBase64,
      mimeType: $.model.photoMimeType,
    }),
  );
}

export const quickActionsLogic = {
  init: QuickActionsDef.init(($) =>
    $.set(Types.initialQuickActionsModel)
      .run(LoadFondGroups.make({ spaceId: SPACE_ID }))
      .run(QuickActionsCommands.LoadSignedInHint.make({})),
  ),

  update: {
    SignedInHintLoaded: (
      $: QuickActionsUpdate,
      { signedInHint }: typeof Types.QuickActionsMessage.cases.SignedInHintLoaded.Type,
    ) => $.evolve({ signedInHint }),
    OpenedMenu: ($: QuickActionsUpdate) => $.evolve(Helpers.OPENED_MENU_PATCH),
    OpenedSheet: (
      $: QuickActionsUpdate,
      { mode }: typeof Types.QuickActionsMessage.cases.OpenedSheet.Type,
    ) => $.evolve(Helpers.openedSheetPatch($.model, mode)),
    ClosedSheet: ($: QuickActionsUpdate) => $.evolve(CLOSED_PATCH),
    TappedAccount: ($: QuickActionsUpdate) =>
      $.evolve(CLOSED_PATCH).emit(QuickActionsEvents.RequestedAccount()),
    TappedOpenShoppingList: ($: QuickActionsUpdate) =>
      $.evolve(CLOSED_PATCH).emit(QuickActionsEvents.RequestedShoppingList()),
    TappedOpenPantry: ($: QuickActionsUpdate) =>
      $.evolve(CLOSED_PATCH).emit(QuickActionsEvents.RequestedPantry()),
    TappedOpenToday: ($: QuickActionsUpdate) =>
      $.evolve(CLOSED_PATCH).emit(QuickActionsEvents.RequestedToday()),
    SelectedProfile: ($: QuickActionsUpdate, { profileId }: { readonly profileId: string }) =>
      $.evolve({ selectedProfileId: profileId }),
    SelectedPhoto: (
      $: QuickActionsUpdate,
      payload: typeof Types.QuickActionsMessage.cases.SelectedPhoto.Type,
    ) => $.evolve(Helpers.selectedPhotoPatch(payload)),
    ClearedPhoto: ($: QuickActionsUpdate) => $.evolve(Helpers.EMPTY_PHOTO),
    SelectedMealSlot: (
      $: QuickActionsUpdate,
      { mealSlot }: typeof Types.QuickActionsMessage.cases.SelectedMealSlot.Type,
    ) =>
      $.evolve({
        mealSlot,
        parsedMeal: $.model.parsedMeal ? { ...$.model.parsedMeal, mealSlot } : null,
      }),
    UpdatedMealNote: ($: QuickActionsUpdate, { value }: { readonly value: string }) =>
      $.evolve({ mealNote: value, mealError: null }),
    ToggledMealAutoSave: ($: QuickActionsUpdate, { enabled }: { readonly enabled: boolean }) =>
      $.evolve({ mealAutoSave: enabled }),
    SubmittedMealParse: ($: QuickActionsUpdate) => {
      if ($.model.mealParsing) {
        return $.model;
      }
      const note = $.model.mealNote.trim();
      if (!Helpers.hasPhotoAttachment($.model) && !note) {
        return $.evolve({ mealError: 'Add a meal photo or describe what you ate first.' });
      }
      const { activeProfileId, todayDate } = readCtx($);
      return $.evolve({ mealParsing: true, mealError: null, mealSuccess: null }).run(
        ParseMealPhoto.make(
          Helpers.buildParseMealInput(SPACE_ID, activeProfileId, todayDate, $.model, note),
        ),
      );
    },
    MealParseFinished: (
      $: QuickActionsUpdate,
      {
        ok,
        meal,
        savedMealId,
        runtime,
        error,
      }: typeof Types.QuickActionsMessage.cases.MealParseFinished.Type,
    ) => {
      if (!ok || !meal) {
        return $.evolve({
          mealParsing: false,
          mealError: error ?? 'Could not estimate this meal. Try again.',
        });
      }
      const next = $.evolve(Helpers.mealParseSuccessPatch(meal, savedMealId, runtime));
      return savedMealId === null ? next : next.run(LoadFondGroups.make({ spaceId: SPACE_ID }));
    },
    EditedParsedMealTitle: ($: QuickActionsUpdate, { value }: { readonly value: string }) =>
      $.model.parsedMeal
        ? $.evolve({ parsedMeal: { ...$.model.parsedMeal, title: value }, mealError: null })
        : $.model,
    EditedParsedMealMacro: (
      $: QuickActionsUpdate,
      { field, value }: typeof Types.QuickActionsMessage.cases.EditedParsedMealMacro.Type,
    ) =>
      $.model.parsedMeal
        ? $.evolve({
            parsedMeal: { ...$.model.parsedMeal, [field]: Helpers.parseNonNegativeInt(value) },
            mealError: null,
          })
        : $.model,
    StartedManualMeal: ($: QuickActionsUpdate) =>
      $.evolve({
        mealError: null,
        mealSuccess: null,
        parsedMeal: {
          title: $.model.mealNote.trim(),
          mealSlot: $.model.mealSlot,
          kcal: 0,
          proteinG: 0,
          carbsG: 0,
          fatG: 0,
          confidence: 1,
          items: [],
          notes: '',
        },
      }),
    LoggedRecentMeal: (
      $: QuickActionsUpdate,
      payload: typeof Types.QuickActionsMessage.cases.LoggedRecentMeal.Type,
    ) => {
      if ($.model.mealSaving) {
        return $.model;
      }
      const { activeProfileId, todayDate } = readCtx($);
      return $.evolve({ mealSaving: true, mealError: null, mealSuccess: null }).run(
        SaveLoggedMeal.make({
          spaceId: SPACE_ID,
          profileId: activeProfileId,
          date: todayDate,
          mealSlot: payload.mealSlot,
          title: payload.title,
          notes: 'Quick re-logged meal',
          kcal: payload.kcal,
          proteinG: payload.proteinG,
          carbsG: payload.carbsG,
          fatG: payload.fatG,
          source: 'manual',
        }),
      );
    },
    SubmittedSaveMeal: ($: QuickActionsUpdate) => {
      const meal = $.model.parsedMeal;
      if ($.model.mealSaving || !meal) {
        return $.model;
      }
      const title = meal.title.trim();
      if (!title) {
        return $.evolve({ mealError: 'Enter a meal title before saving.' });
      }
      const { activeProfileId, todayDate } = readCtx($);
      return $.evolve({ mealSaving: true, mealError: null, mealSuccess: null }).run(
        SaveLoggedMeal.make(
          Helpers.buildSaveMealInput(
            SPACE_ID,
            activeProfileId,
            todayDate,
            meal,
            title,
            Helpers.hasPhotoAttachment($.model),
          ),
        ),
      );
    },
    MealSaveFinished: (
      $: QuickActionsUpdate,
      { ok, title, error }: typeof Types.QuickActionsMessage.cases.MealSaveFinished.Type,
    ) =>
      ok
        ? $.evolve(Helpers.mealSaveSuccessPatch(title))
        : $.evolve({ mealSaving: false, mealError: error ?? 'Could not save meal. Try again.' }),
    ResetMealDraft: ($: QuickActionsUpdate) => $.evolve(Helpers.RESET_MEAL_DRAFT_PATCH),
    UpdatedReceiptNote: ($: QuickActionsUpdate, { value }: { readonly value: string }) =>
      $.evolve({ receiptNote: value, receiptError: null }),
    SubmittedReceiptParse: ($: QuickActionsUpdate) => {
      if ($.model.receiptParsing) {
        return $.model;
      }
      const note = $.model.receiptNote.trim();
      if (!Helpers.hasPhotoAttachment($.model) && !note) {
        return $.evolve({ receiptError: 'Add a receipt photo or list groceries first.' });
      }
      const { activeProfileId } = readCtx($);
      return $.evolve({ receiptParsing: true, receiptError: null, receiptSuccess: null }).run(
        ParseReceiptPhoto.make(
          Helpers.buildParseReceiptInput(SPACE_ID, activeProfileId, $.model, note),
        ),
      );
    },
    ReceiptParseFinished: (
      $: QuickActionsUpdate,
      {
        ok,
        store,
        items,
        savedCount,
        runtime,
        error,
      }: typeof Types.QuickActionsMessage.cases.ReceiptParseFinished.Type,
    ) => {
      if (!ok) {
        return $.evolve({
          receiptParsing: false,
          receiptError: error ?? 'Could not parse receipt. Try again.',
        });
      }
      const next = $.evolve(Helpers.receiptParseSuccessPatch(store, items, savedCount, runtime));
      return savedCount > 0 ? next.run(LoadFondGroups.make({ spaceId: SPACE_ID })) : next;
    },
    ToggledReceiptItem: ($: QuickActionsUpdate, { index }: { readonly index: number }) =>
      $.evolve({
        parsedReceiptItems: $.model.parsedReceiptItems.map((item, idx) =>
          idx === index ? { ...item, selected: !item.selected } : item,
        ),
        receiptError: null,
      }),
    CycledReceiptStorage: ($: QuickActionsUpdate, { index }: { readonly index: number }) =>
      $.evolve({
        parsedReceiptItems: $.model.parsedReceiptItems.map((item, idx) =>
          idx === index ? { ...item, storage: Helpers.nextReceiptStorage(item.storage) } : item,
        ),
        receiptError: null,
      }),
    RemovedReceiptItem: ($: QuickActionsUpdate, { index }: { readonly index: number }) =>
      $.evolve({
        parsedReceiptItems: $.model.parsedReceiptItems.filter((_, idx) => idx !== index),
        receiptError: null,
      }),
    SubmittedSaveReceipt: ($: QuickActionsUpdate) => {
      if ($.model.receiptSaving) {
        return $.model;
      }
      const selected = $.model.parsedReceiptItems.filter((item) => item.selected);
      if (Array.isReadonlyArrayEmpty(selected)) {
        return $.evolve({
          receiptError: 'Select at least one grocery item to add to your pantry.',
        });
      }
      const { activeProfileId, shoppingItems } = readCtx($);
      const reconcileShoppingIds = Helpers.findMatchingOpenShoppingIds(selected, shoppingItems);
      return $.evolve({ receiptSaving: true, receiptError: null, receiptSuccess: null }).run(
        SaveReceiptGroceries.make({
          spaceId: SPACE_ID,
          addedBy: activeProfileId,
          items: selected,
          reconcileShoppingIds,
        }),
      );
    },
    ReceiptSaveFinished: (
      $: QuickActionsUpdate,
      {
        ok,
        savedCount,
        reconciledCount,
        error,
      }: typeof Types.QuickActionsMessage.cases.ReceiptSaveFinished.Type,
    ) =>
      ok
        ? $.evolve(Helpers.receiptSaveSuccessPatch(savedCount, reconciledCount ?? 0))
        : $.evolve({
            receiptSaving: false,
            receiptError: error ?? 'Could not add groceries. Try again.',
          }),
    ResetReceiptDraft: ($: QuickActionsUpdate) => $.evolve(Helpers.RESET_RECEIPT_DRAFT_PATCH),
    UpdatedChatDraft: ($: QuickActionsUpdate, { value }: { readonly value: string }) =>
      $.evolve({ chatDraft: value, chatError: null }),
    TappedStarterPrompt: ($: QuickActionsUpdate, { prompt }: { readonly prompt: string }) =>
      submitAgentChatTurn($, prompt),
    SubmittedChatMessage: ($: QuickActionsUpdate) => submitAgentChatTurn($, $.model.chatDraft),
    AgentChatFinished: (
      $: QuickActionsUpdate,
      {
        ok,
        reply,
        executedActions,
        runtime,
        error,
      }: typeof Types.QuickActionsMessage.cases.AgentChatFinished.Type,
    ) => {
      if (!ok) {
        return $.evolve({
          chatSending: false,
          chatError: error ?? 'Fond coach could not reply. Try again.',
        });
      }
      const next = $.evolve(Helpers.agentChatReplyPatch($.model, reply, executedActions, runtime));
      return Array.isReadonlyArrayNonEmpty(executedActions)
        ? next.run(LoadFondGroups.make({ spaceId: SPACE_ID }))
        : next;
    },
    ClearedChat: ($: QuickActionsUpdate) => $.evolve(Helpers.CLEARED_CHAT_PATCH),
  },
};
