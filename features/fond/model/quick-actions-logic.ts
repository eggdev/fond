import { LoadFondGroups } from '@features/fond/model/load-fond-groups';
import { ParseMealPhoto } from '@features/fond/model/parse-meal-photo';
import { ParseReceiptPhoto } from '@features/fond/model/parse-receipt-photo';
import { ProfilesQuery } from '@features/fond/model/profiles-query';
import * as Helpers from '@features/fond/model/quick-actions-helpers';
import * as Types from '@features/fond/model/quick-actions-types';
import { SaveLoggedMeal } from '@features/fond/model/save-logged-meal';
import { SaveReceiptGroceries } from '@features/fond/model/save-receipt-groceries';
import { SendAgentChat } from '@features/fond/model/send-agent-chat';
import { TodayClockQuery } from '@features/fond/model/today-clock-query';
import * as Access from '@repo/access/contract/access';
import type { Update } from '@repo/application/ui/update';
import { Array, Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const SPACE_ID = Access.generalSpaceId;

export const AGENT_STARTER_PROMPTS: ReadonlyArray<string> = [
  'What high-protein dinner can we make from our pantry tonight?',
  'How are my calories and protein tracking today?',
  'Log a 40g protein chicken rice bowl for lunch',
  'What groceries are running low this week?',
];

export const QuickActionsEvents = UiSchema.TaggedEnum({
  RequestedAccount: {},
});

export const quickActionsDefinition = {
  name: 'FondQuickActions',
  props: Schema.Struct({ activeProfileId: Schema.optional(Schema.String) }),
  model: Types.QuickActionsModel,
  message: Types.QuickActionsMessage,
  events: QuickActionsEvents,
  queries: {
    profiles: { query: ProfilesQuery, args: () => ({ spaceId: SPACE_ID }) },
    clock: { query: TodayClockQuery, args: () => ({}) },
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
  const { photoBase64, photoMimeType } = $.model;
  return $.evolve(turn.patch).run(
    SendAgentChat.make({
      spaceId: SPACE_ID,
      profileId: activeProfileId,
      date: todayDate,
      messages: turn.apiMessages,
      imageBase64: photoBase64,
      mimeType: photoMimeType,
    }),
  );
}

export const quickActionsLogic = {
  init: QuickActionsDef.init(($) =>
    $.set(Types.initialQuickActionsModel).run(LoadFondGroups.make({ spaceId: SPACE_ID })),
  ),

  update: {
    OpenedMenu: ($: QuickActionsUpdate) =>
      $.evolve({
        ...Helpers.EMPTY_PHOTO,
        sheetMode: 'menu',
        mealError: null,
        receiptError: null,
        chatError: null,
      }),

    OpenedSheet: (
      $: QuickActionsUpdate,
      { mode }: typeof Types.QuickActionsMessage.cases.OpenedSheet.Type,
    ) =>
      $.evolve({
        ...(mode === $.model.sheetMode ? {} : Helpers.EMPTY_PHOTO),
        sheetMode: mode,
        mealError: null,
        mealSuccess: null,
        receiptError: null,
        receiptSuccess: null,
        chatError: null,
      }),

    ClosedSheet: ($: QuickActionsUpdate) =>
      $.evolve({ ...Helpers.EMPTY_PHOTO, sheetMode: 'closed' }),

    TappedAccount: ($: QuickActionsUpdate) =>
      $.evolve({ ...Helpers.EMPTY_PHOTO, sheetMode: 'closed' }).emit(
        QuickActionsEvents.RequestedAccount(),
      ),

    SelectedProfile: ($: QuickActionsUpdate, { profileId }: { readonly profileId: string }) =>
      $.evolve({ selectedProfileId: profileId }),

    SelectedPhoto: (
      $: QuickActionsUpdate,
      {
        base64,
        mimeType,
        previewUri,
        label,
      }: typeof Types.QuickActionsMessage.cases.SelectedPhoto.Type,
    ) =>
      $.evolve({
        photoBase64: base64,
        photoMimeType: mimeType,
        photoPreviewUri: previewUri,
        photoLabel: label,
        mealError: null,
        receiptError: null,
        chatError: null,
      }),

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
        ParseMealPhoto.make({
          spaceId: SPACE_ID,
          profileId: activeProfileId,
          date: todayDate,
          mealSlot: $.model.mealSlot,
          note,
          imageBase64: $.model.photoBase64,
          mimeType: $.model.photoMimeType,
          autoSave: $.model.mealAutoSave,
        }),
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

    ResetMealDraft: ($: QuickActionsUpdate) =>
      $.evolve({
        ...Helpers.EMPTY_PHOTO,
        parsedMeal: null,
        mealNote: '',
        mealError: null,
        mealSuccess: null,
      }),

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
        ParseReceiptPhoto.make({
          spaceId: SPACE_ID,
          addedBy: activeProfileId,
          note,
          imageBase64: $.model.photoBase64,
          mimeType: $.model.photoMimeType,
          autoSave: false,
        }),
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
      const { activeProfileId } = readCtx($);
      return $.evolve({ receiptSaving: true, receiptError: null, receiptSuccess: null }).run(
        SaveReceiptGroceries.make({ spaceId: SPACE_ID, addedBy: activeProfileId, items: selected }),
      );
    },

    ReceiptSaveFinished: (
      $: QuickActionsUpdate,
      { ok, savedCount, error }: typeof Types.QuickActionsMessage.cases.ReceiptSaveFinished.Type,
    ) =>
      ok
        ? $.evolve(Helpers.receiptSaveSuccessPatch(savedCount))
        : $.evolve({
            receiptSaving: false,
            receiptError: error ?? 'Could not add groceries. Try again.',
          }),

    ResetReceiptDraft: ($: QuickActionsUpdate) =>
      $.evolve({
        ...Helpers.EMPTY_PHOTO,
        parsedReceiptItems: [],
        receiptStore: null,
        receiptNote: '',
        receiptError: null,
        receiptSuccess: null,
      }),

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
      const assistantEntry: Types.AgentChatEntry = {
        id: `msg-${$.model.nextChatSeq}`,
        role: 'assistant',
        content: reply,
        hasPhoto: false,
        actions: executedActions,
        runtime,
      };
      const next = $.evolve({
        chatSending: false,
        chatError: null,
        chatMessages: [...$.model.chatMessages, assistantEntry],
        nextChatSeq: $.model.nextChatSeq + 1,
      });
      return Array.isReadonlyArrayNonEmpty(executedActions)
        ? next.run(LoadFondGroups.make({ spaceId: SPACE_ID }))
        : next;
    },

    ClearedChat: ($: QuickActionsUpdate) =>
      $.evolve({ ...Helpers.EMPTY_PHOTO, chatMessages: [], chatDraft: '', chatError: null }),
  },
};
