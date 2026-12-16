import * as Native from '@effect/ui-native/Native';
import { LoadFondGroups } from '@features/fond/model/load-fond-groups';
import { ParseMealPhoto } from '@features/fond/model/parse-meal-photo';
import { ParseReceiptPhoto } from '@features/fond/model/parse-receipt-photo';
import * as Commands from '@features/fond/model/quick-actions-commands';
import * as Helpers from '@features/fond/model/quick-actions-helpers';
import * as Logic from '@features/fond/model/quick-actions-logic';
import * as Types from '@features/fond/model/quick-actions-types';
import { SaveLoggedMeal } from '@features/fond/model/save-logged-meal';
import { SaveReceiptGroceries } from '@features/fond/model/save-receipt-groceries';
import { SendAgentChat } from '@features/fond/model/send-agent-chat';
import * as Access from '@repo/access/contract/access';
import type { Update } from '@repo/application/ui/update';
import * as NativeDrawer from '@repo/design-system/ui/native/drawer';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Array, Effect, Layer, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';
import type { View } from 'effect/ui';

import * as FondNative from '@/lib/fond-native';
import * as PhotoCapture from '@/lib/photo-capture';
import * as QuickActionsChat from '@/src/quick-actions-chat';
import * as QuickActionsSheets from '@/src/quick-actions-sheets';

const SPACE_ID = Access.generalSpaceId;
const CLOSED_PATCH = { ...Helpers.EMPTY_PHOTO, sheetMode: 'closed' as const };
const NativePhotoTarget = Schema.Literals(['meal', 'receipt', 'chat']);
const NativePhotoSource = Schema.Literals(['camera', 'library']);

const NativePhotoMessage = UiSchema.TaggedEnum({
  RequestedPhotoCapture: { target: NativePhotoTarget, source: NativePhotoSource },
  PhotoCaptureFinished: {
    target: NativePhotoTarget,
    source: NativePhotoSource,
    ok: Schema.Boolean,
    base64: Schema.NullOr(Schema.String),
    mimeType: Schema.NullOr(Schema.String),
    uri: Schema.NullOr(Schema.String),
    cancelled: Schema.Boolean,
    error: Schema.NullOr(Schema.String),
  },
});

const NativeQuickActionsMessage = Schema.Union([Types.QuickActionsMessage, NativePhotoMessage]);
type NativeMessage = typeof NativeQuickActionsMessage.Type;

const NativeQuickActionsEvents = UiSchema.TaggedEnum({
  Closed: {},
  RequestedAccount: {},
  RequestedShoppingList: {},
  RequestedPantry: {},
  RequestedToday: {},
});

const PlaySuccessHaptic = Command.make('native/PlaySuccessHaptic', {}, () =>
  Effect.sync(() => FondNative.playHaptic('success')).pipe(Effect.as(Component.noop)),
);
const liftMsg = (message: Types.QuickActionsMessageType): NativeMessage => message;

/** Native camera/library capture command wrapping `expo-image-picker`. */
export class CapturePhotoCommand extends Command.Service<CapturePhotoCommand>()(
  'native/CapturePhoto',
  {
    args: { target: NativePhotoTarget, source: NativePhotoSource },
    success: NativePhotoMessage,
    mode: 'switch',
  },
) {
  static readonly layer = this.toLayer(
    Effect.succeed(({ target, source }) =>
      Effect.promise(() => PhotoCapture.capturePhoto(source)).pipe(
        Effect.map((res) =>
          NativePhotoMessage.PhotoCaptureFinished({
            target,
            source,
            ok: res.ok,
            base64: res.ok ? res.photo.base64 : null,
            mimeType: res.ok ? res.photo.mimeType : null,
            uri: res.ok ? res.photo.uri : null,
            cancelled: res.ok ? false : res.cancelled,
            error: res.ok ? null : (res.error ?? null),
          }),
        ),
      ),
    ),
  );
}

const SheetDef = Native.component({
  name: 'NativeQuickActionsSheet',
  props: Schema.Struct({ open: Schema.Boolean, activeProfileId: Schema.optional(Schema.String) }),
  model: Types.QuickActionsModel,
  message: NativeQuickActionsMessage,
  events: NativeQuickActionsEvents,
  queries: Logic.quickActionsDefinition.queries,
  reads: Theme.nativeThemeReads,
});
type SheetUpdate = Update<typeof SheetDef>;

/** Native pageSheet modal host with safe-area and keyboard avoidance injected from the app shell. */
export type PresentSheetWrap = <M, R>(
  h: Theme.ThemedH<M>,
  onDismiss: M,
  content: Native.NoTextInput<M, R>,
) => Native.NoTextInput<M, R>;

const sheetHandlers: QuickActionsSheets.QuickActionsHandlers<NativeMessage> = {
  send: liftMsg,
  capturePhoto: (target, source) => NativePhotoMessage.RequestedPhotoCapture({ target, source }),
};
const readCtx = ($: SheetUpdate) =>
  Helpers.deriveQuickActionsContext($.model, $.queries, $.props.activeProfileId);

function runParseMeal($: SheetUpdate, photo: Partial<Types.QuickActionsModelType>, note: string) {
  const { activeProfileId, todayDate } = readCtx($);
  return $.evolve({ ...photo, mealParsing: true, mealError: null, mealSuccess: null }).run(
    ParseMealPhoto.make({
      spaceId: SPACE_ID,
      profileId: activeProfileId,
      date: todayDate,
      mealSlot: $.model.mealSlot,
      note,
      imageBase64: photo.photoBase64 ?? $.model.photoBase64,
      mimeType: photo.photoMimeType ?? $.model.photoMimeType,
      autoSave: $.model.mealAutoSave,
    }).pipe(Command.map(liftMsg)),
  );
}

function runParseReceipt(
  $: SheetUpdate,
  photo: Partial<Types.QuickActionsModelType>,
  note: string,
) {
  const { activeProfileId } = readCtx($);
  return $.evolve({ ...photo, receiptParsing: true, receiptError: null, receiptSuccess: null }).run(
    ParseReceiptPhoto.make({
      spaceId: SPACE_ID,
      addedBy: activeProfileId,
      note,
      imageBase64: photo.photoBase64 ?? $.model.photoBase64,
      mimeType: photo.photoMimeType ?? $.model.photoMimeType,
      autoSave: false,
    }).pipe(Command.map(liftMsg)),
  );
}

function submitChatTurn($: SheetUpdate, rawText: string, rejectEmpty: boolean) {
  if ($.model.chatSending) {
    return $.model;
  }
  const turn = Helpers.buildChatTurn($.model, rawText);
  if (!turn.hasContent) {
    return rejectEmpty
      ? $.evolve({
          chatError: 'Nothing to send yet. Enter a message or attach a photo and try again.',
        })
      : $.model;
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
    }).pipe(Command.map(liftMsg)),
  );
}

function handlePhotoCaptured(
  $: SheetUpdate,
  msg: typeof NativePhotoMessage.cases.PhotoCaptureFinished.Type,
) {
  if (msg.cancelled) {
    return $.model;
  }
  if (!msg.ok || msg.base64 === null || msg.mimeType === null || msg.uri === null) {
    const err = msg.error ?? 'Could not capture photo. Try again.';
    if (msg.target === 'meal') {
      return $.evolve({ mealError: err });
    }
    return msg.target === 'receipt'
      ? $.evolve({ receiptError: err })
      : $.evolve({ chatError: err });
  }
  const photo = {
    photoBase64: msg.base64,
    photoMimeType: msg.mimeType,
    photoPreviewUri: msg.uri,
    photoLabel: msg.source === 'camera' ? 'Camera photo' : 'Library photo',
  };
  if (msg.target === 'meal') {
    return runParseMeal($, photo, $.model.mealNote.trim());
  }
  return msg.target === 'receipt'
    ? runParseReceipt($, photo, $.model.receiptNote.trim())
    : $.evolve({ ...photo, chatError: null });
}

/** Creates the Quick Actions bottom drawer and native pageSheet workspace host. */
export function createQuickActionsSheet(presentSheet: PresentSheetWrap) {
  return SheetDef.make({
    init: ($) =>
      $.set(Types.initialQuickActionsModel)
        .run(LoadFondGroups.make({ spaceId: SPACE_ID }))
        .run(Commands.LoadSignedInHint.make({}).pipe(Command.map(liftMsg))),
    update: {
      SignedInHintLoaded: ($, { signedInHint }) => $.evolve({ signedInHint }),
      OpenedMenu: ($) => $.evolve(Helpers.OPENED_MENU_PATCH),
      OpenedSheet: ($, { mode }) => $.evolve(Helpers.openedSheetPatch($.model, mode)),
      ClosedSheet: ($) => $.evolve(CLOSED_PATCH).emit(NativeQuickActionsEvents.Closed()),
      TappedAccount: ($) =>
        $.evolve(CLOSED_PATCH).emit(NativeQuickActionsEvents.RequestedAccount()),
      TappedOpenShoppingList: ($) =>
        $.evolve(CLOSED_PATCH).emit(NativeQuickActionsEvents.RequestedShoppingList()),
      TappedOpenPantry: ($) =>
        $.evolve(CLOSED_PATCH).emit(NativeQuickActionsEvents.RequestedPantry()),
      TappedOpenToday: ($) =>
        $.evolve(CLOSED_PATCH).emit(NativeQuickActionsEvents.RequestedToday()),
      SelectedProfile: ($, { profileId }) => $.evolve({ selectedProfileId: profileId }),
      SelectedPhoto: ($, payload) => $.evolve(Helpers.selectedPhotoPatch(payload)),
      ClearedPhoto: ($) => $.evolve(Helpers.EMPTY_PHOTO),
      RequestedPhotoCapture: ($, { target, source }) =>
        $.run(
          CapturePhotoCommand.make({ target, source }).pipe(Command.map((m): NativeMessage => m)),
        ),
      PhotoCaptureFinished: handlePhotoCaptured,
      SelectedMealSlot: ($, { mealSlot }) =>
        $.evolve({
          mealSlot,
          parsedMeal: $.model.parsedMeal ? { ...$.model.parsedMeal, mealSlot } : null,
        }),
      UpdatedMealNote: ($, { value }) => $.evolve({ mealNote: value, mealError: null }),
      ToggledMealAutoSave: ($, { enabled }) => $.evolve({ mealAutoSave: enabled }),
      SubmittedMealParse: ($) => {
        const note = $.model.mealNote.trim();
        if ($.model.mealParsing) {
          return $.model;
        }
        return !Helpers.hasPhotoAttachment($.model) && !note
          ? $.evolve({ mealError: 'Add a meal photo or describe what you ate first.' })
          : runParseMeal($, {}, note);
      },
      MealParseFinished: ($, { ok, meal, savedMealId, runtime, error }) => {
        if (!ok || !meal) {
          return $.evolve({
            mealParsing: false,
            mealError: error ?? 'Could not estimate this meal. Try again.',
          });
        }
        const next = $.evolve(Helpers.mealParseSuccessPatch(meal, savedMealId, runtime));
        return savedMealId === null
          ? next
          : next.run(LoadFondGroups.make({ spaceId: SPACE_ID })).run(PlaySuccessHaptic.make());
      },
      EditedParsedMealTitle: ($, { value }) =>
        $.model.parsedMeal
          ? $.evolve({ parsedMeal: { ...$.model.parsedMeal, title: value }, mealError: null })
          : $.model,
      EditedParsedMealMacro: ($, { field, value }) =>
        $.model.parsedMeal
          ? $.evolve({
              parsedMeal: { ...$.model.parsedMeal, [field]: Helpers.parseNonNegativeInt(value) },
              mealError: null,
            })
          : $.model,
      StartedManualMeal: ($) =>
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
      LoggedRecentMeal: ($, payload) => {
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
          }).pipe(Command.map(liftMsg)),
        );
      },
      SubmittedSaveMeal: ($) => {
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
          ).pipe(Command.map(liftMsg)),
        );
      },
      MealSaveFinished: ($, { ok, title, error }) =>
        ok
          ? $.evolve(Helpers.mealSaveSuccessPatch(title)).run(PlaySuccessHaptic.make())
          : $.evolve({ mealSaving: false, mealError: error ?? 'Could not save meal. Try again.' }),
      ResetMealDraft: ($) => $.evolve(Helpers.RESET_MEAL_DRAFT_PATCH),
      UpdatedReceiptNote: ($, { value }) => $.evolve({ receiptNote: value, receiptError: null }),
      SubmittedReceiptParse: ($) => {
        const note = $.model.receiptNote.trim();
        if ($.model.receiptParsing) {
          return $.model;
        }
        return !Helpers.hasPhotoAttachment($.model) && !note
          ? $.evolve({ receiptError: 'Add a receipt photo or list groceries first.' })
          : runParseReceipt($, {}, note);
      },
      ReceiptParseFinished: ($, { ok, store, items, savedCount, runtime, error }) => {
        if (!ok) {
          return $.evolve({
            receiptParsing: false,
            receiptError: error ?? 'Could not parse receipt. Try again.',
          });
        }
        const next = $.evolve(Helpers.receiptParseSuccessPatch(store, items, savedCount, runtime));
        return savedCount > 0 ? next.run(LoadFondGroups.make({ spaceId: SPACE_ID })) : next;
      },
      ToggledReceiptItem: ($, { index }) =>
        $.evolve({
          parsedReceiptItems: $.model.parsedReceiptItems.map((item, idx) =>
            idx === index ? { ...item, selected: !item.selected } : item,
          ),
          receiptError: null,
        }),
      CycledReceiptStorage: ($, { index }) =>
        $.evolve({
          parsedReceiptItems: $.model.parsedReceiptItems.map((item, idx) =>
            idx === index ? { ...item, storage: Helpers.nextReceiptStorage(item.storage) } : item,
          ),
          receiptError: null,
        }),
      RemovedReceiptItem: ($, { index }) =>
        $.evolve({
          parsedReceiptItems: $.model.parsedReceiptItems.filter((_, idx) => idx !== index),
          receiptError: null,
        }),
      SubmittedSaveReceipt: ($) => {
        const selected = $.model.parsedReceiptItems.filter((item) => item.selected);
        if ($.model.receiptSaving) {
          return $.model;
        }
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
          }).pipe(Command.map(liftMsg)),
        );
      },
      ReceiptSaveFinished: ($, { ok, savedCount, reconciledCount, error }) =>
        ok
          ? $.evolve(Helpers.receiptSaveSuccessPatch(savedCount, reconciledCount ?? 0)).run(
              PlaySuccessHaptic.make(),
            )
          : $.evolve({
              receiptSaving: false,
              receiptError: error ?? 'Could not add groceries. Try again.',
            }),
      ResetReceiptDraft: ($) => $.evolve(Helpers.RESET_RECEIPT_DRAFT_PATCH),
      UpdatedChatDraft: ($, { value }) => $.evolve({ chatDraft: value, chatError: null }),
      TappedStarterPrompt: ($, { prompt }) => submitChatTurn($, prompt, false),
      SubmittedChatMessage: ($) => submitChatTurn($, $.model.chatDraft, true),
      AgentChatFinished: ($, { ok, reply, executedActions, runtime, error }) => {
        if (!ok) {
          return $.evolve({
            chatSending: false,
            chatError: error ?? 'Fond coach could not reply. Try again.',
          });
        }
        const next = $.evolve(
          Helpers.agentChatReplyPatch($.model, reply, executedActions, runtime),
        );
        return Array.isReadonlyArrayNonEmpty(executedActions)
          ? next.run(LoadFondGroups.make({ spaceId: SPACE_ID }))
          : next;
      },
      ClearedChat: ($) => $.evolve(Helpers.CLEARED_CHAT_PATCH),
    },
    view: (h, model) => {
      const mode = model.sheetMode === 'closed' ? 'menu' : model.sheetMode;
      const { openShoppingCount, selectedReceiptCount, recentMeals } =
        Logic.deriveQuickActionsContext(model, h.queries, h.props.activeProfileId);
      const isFullWorkspace =
        h.props.open &&
        (mode === 'agent-chat' || mode === 'track-meal' || mode === 'add-groceries');
      const workspaceBody = () => {
        if (mode === 'track-meal') {
          return QuickActionsSheets.renderTrackMealSheet(h, model, recentMeals, sheetHandlers);
        }
        if (mode === 'add-groceries') {
          return QuickActionsSheets.renderAddGroceriesSheet(
            h,
            model,
            selectedReceiptCount,
            sheetHandlers,
          );
        }
        return QuickActionsChat.renderAgentChatSheet(h, model, openShoppingCount, sheetHandlers);
      };
      return h.view.children(
        NativeDrawer.drawer<NativeMessage, View.Requirements<ReturnType<typeof workspaceBody>>>(h, {
          key: 'quick-actions-drawer',
          open: h.props.open && mode === 'menu',
          direction: 'bottom',
          handleOnly: true,
          onOpenChange: (open) => (open ? undefined : Types.QuickActionsMessage.ClosedSheet()),
          view: (d) =>
            h.view.children(
              d
                .content()
                ?.children(
                  d.handle(),
                  QuickActionsChat.renderQuickActionsMenu(
                    h,
                    openShoppingCount,
                    sheetHandlers,
                    d.title(),
                  ),
                ),
            ),
        }),
        isFullWorkspace &&
          presentSheet(h, Types.QuickActionsMessage.ClosedSheet(), workspaceBody()),
      );
    },
  }).pipe(
    Component.provide(
      Layer.mergeAll(Commands.QuickActionsCommandsLayer, CapturePhotoCommand.layer),
    ),
  );
}
