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

const NativeQuickActionsEvents = UiSchema.TaggedEnum({ Closed: {}, RequestedAccount: {} });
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

function makeParseMealCommand(
  profileId: string,
  date: string,
  model: Types.QuickActionsModelType,
  note: string,
  imageBase64: string | null,
  mimeType: string | null,
) {
  return ParseMealPhoto.make({
    spaceId: SPACE_ID,
    profileId,
    date,
    mealSlot: model.mealSlot,
    note,
    imageBase64,
    mimeType,
    autoSave: model.mealAutoSave,
  }).pipe(Command.map(liftMsg));
}

function makeParseReceiptCommand(
  addedBy: string,
  note: string,
  imageBase64: string | null,
  mimeType: string | null,
) {
  return ParseReceiptPhoto.make({
    spaceId: SPACE_ID,
    addedBy,
    note,
    imageBase64,
    mimeType,
    autoSave: false,
  }).pipe(Command.map(liftMsg));
}

function makeAgentChatCommand(
  profileId: string,
  date: string,
  model: Types.QuickActionsModelType,
  messages: ReadonlyArray<{ readonly role: 'user' | 'assistant'; readonly content: string }>,
) {
  return SendAgentChat.make({
    spaceId: SPACE_ID,
    profileId,
    date,
    messages,
    imageBase64: model.photoBase64,
    mimeType: model.photoMimeType,
  }).pipe(Command.map(liftMsg));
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

const sheetHandlers: QuickActionsSheets.QuickActionsHandlers<NativeMessage> = {
  send: liftMsg,
  capturePhoto: (target, source) => NativePhotoMessage.RequestedPhotoCapture({ target, source }),
};

/** Neighborhood-style Quick Actions bottom sheet hosting menu, Track meal, Add groceries, and Fond Agent chat. */
export const QuickActionsSheet = SheetDef.make({
  init: ($) =>
    $.set(Types.initialQuickActionsModel).run(LoadFondGroups.make({ spaceId: SPACE_ID })),
  update: {
    OpenedMenu: ($) =>
      $.evolve({
        ...Helpers.EMPTY_PHOTO,
        sheetMode: 'menu',
        mealError: null,
        receiptError: null,
        chatError: null,
      }),
    OpenedSheet: ($, { mode }) =>
      $.evolve({
        ...(mode === $.model.sheetMode ? {} : Helpers.EMPTY_PHOTO),
        sheetMode: mode,
        mealError: null,
        mealSuccess: null,
        receiptError: null,
        receiptSuccess: null,
        chatError: null,
      }),
    ClosedSheet: ($) =>
      $.evolve({ ...Helpers.EMPTY_PHOTO, sheetMode: 'closed' }).emit(
        NativeQuickActionsEvents.Closed(),
      ),
    TappedAccount: ($) =>
      $.evolve({ ...Helpers.EMPTY_PHOTO, sheetMode: 'closed' }).emit(
        NativeQuickActionsEvents.RequestedAccount(),
      ),
    SelectedProfile: ($, { profileId }) => $.evolve({ selectedProfileId: profileId }),
    SelectedPhoto: ($, { base64, mimeType, previewUri, label }) =>
      $.evolve({
        photoBase64: base64,
        photoMimeType: mimeType,
        photoPreviewUri: previewUri,
        photoLabel: label,
        mealError: null,
        receiptError: null,
        chatError: null,
      }),
    ClearedPhoto: ($) => $.evolve(Helpers.EMPTY_PHOTO),
    RequestedPhotoCapture: ($, { target, source }) =>
      $.run(
        CapturePhotoCommand.make({ target, source }).pipe(Command.map((msg): NativeMessage => msg)),
      ),
    PhotoCaptureFinished: ($, msg) => {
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
      const ctx = Helpers.deriveQuickActionsContext($.model, $.queries, $.props.activeProfileId);
      if (msg.target === 'meal') {
        return $.evolve({ ...photo, mealParsing: true, mealError: null, mealSuccess: null }).run(
          makeParseMealCommand(
            ctx.activeProfileId,
            ctx.todayDate,
            $.model,
            $.model.mealNote.trim(),
            msg.base64,
            msg.mimeType,
          ),
        );
      }
      if (msg.target === 'receipt') {
        return $.evolve({
          ...photo,
          receiptParsing: true,
          receiptError: null,
          receiptSuccess: null,
        }).run(
          makeParseReceiptCommand(
            ctx.activeProfileId,
            $.model.receiptNote.trim(),
            msg.base64,
            msg.mimeType,
          ),
        );
      }
      return $.evolve({ ...photo, chatError: null });
    },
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
      if (!Helpers.hasPhotoAttachment($.model) && !note) {
        return $.evolve({ mealError: 'Add a meal photo or describe what you ate first.' });
      }
      const ctx = Helpers.deriveQuickActionsContext($.model, $.queries, $.props.activeProfileId);
      return $.evolve({ mealParsing: true, mealError: null, mealSuccess: null }).run(
        makeParseMealCommand(
          ctx.activeProfileId,
          ctx.todayDate,
          $.model,
          note,
          $.model.photoBase64,
          $.model.photoMimeType,
        ),
      );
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
    SubmittedSaveMeal: ($) => {
      const meal = $.model.parsedMeal;
      if ($.model.mealSaving || !meal) {
        return $.model;
      }
      const title = meal.title.trim();
      if (!title) {
        return $.evolve({ mealError: 'Enter a meal title before saving.' });
      }
      const ctx = Helpers.deriveQuickActionsContext($.model, $.queries, $.props.activeProfileId);
      return $.evolve({ mealSaving: true, mealError: null, mealSuccess: null }).run(
        SaveLoggedMeal.make(
          Helpers.buildSaveMealInput(
            SPACE_ID,
            ctx.activeProfileId,
            ctx.todayDate,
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
    ResetMealDraft: ($) =>
      $.evolve({
        ...Helpers.EMPTY_PHOTO,
        parsedMeal: null,
        mealNote: '',
        mealError: null,
        mealSuccess: null,
      }),
    UpdatedReceiptNote: ($, { value }) => $.evolve({ receiptNote: value, receiptError: null }),
    SubmittedReceiptParse: ($) => {
      const note = $.model.receiptNote.trim();
      if ($.model.receiptParsing) {
        return $.model;
      }
      if (!Helpers.hasPhotoAttachment($.model) && !note) {
        return $.evolve({ receiptError: 'Add a receipt photo or list groceries first.' });
      }
      const ctx = Helpers.deriveQuickActionsContext($.model, $.queries, $.props.activeProfileId);
      return $.evolve({ receiptParsing: true, receiptError: null, receiptSuccess: null }).run(
        makeParseReceiptCommand(
          ctx.activeProfileId,
          note,
          $.model.photoBase64,
          $.model.photoMimeType,
        ),
      );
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
      const ctx = Helpers.deriveQuickActionsContext($.model, $.queries, $.props.activeProfileId);
      return $.evolve({ receiptSaving: true, receiptError: null, receiptSuccess: null }).run(
        SaveReceiptGroceries.make({
          spaceId: SPACE_ID,
          addedBy: ctx.activeProfileId,
          items: selected,
        }).pipe(Command.map(liftMsg)),
      );
    },
    ReceiptSaveFinished: ($, { ok, savedCount, error }) =>
      ok
        ? $.evolve(Helpers.receiptSaveSuccessPatch(savedCount)).run(PlaySuccessHaptic.make())
        : $.evolve({
            receiptSaving: false,
            receiptError: error ?? 'Could not add groceries. Try again.',
          }),
    ResetReceiptDraft: ($) =>
      $.evolve({
        ...Helpers.EMPTY_PHOTO,
        parsedReceiptItems: [],
        receiptStore: null,
        receiptNote: '',
        receiptError: null,
        receiptSuccess: null,
      }),
    UpdatedChatDraft: ($, { value }) => $.evolve({ chatDraft: value, chatError: null }),
    TappedStarterPrompt: ($, { prompt }) => {
      const turn = Helpers.buildChatTurn($.model, prompt);
      if ($.model.chatSending || !turn.hasContent) {
        return $.model;
      }
      const ctx = Helpers.deriveQuickActionsContext($.model, $.queries, $.props.activeProfileId);
      return $.evolve(turn.patch).run(
        makeAgentChatCommand(ctx.activeProfileId, ctx.todayDate, $.model, turn.apiMessages),
      );
    },
    SubmittedChatMessage: ($) => {
      if ($.model.chatSending) {
        return $.model;
      }
      const turn = Helpers.buildChatTurn($.model, $.model.chatDraft);
      if (!turn.hasContent) {
        return $.evolve({
          chatError: 'Nothing to send yet. Enter a message or attach a photo and try again.',
        });
      }
      const ctx = Helpers.deriveQuickActionsContext($.model, $.queries, $.props.activeProfileId);
      return $.evolve(turn.patch).run(
        makeAgentChatCommand(ctx.activeProfileId, ctx.todayDate, $.model, turn.apiMessages),
      );
    },
    AgentChatFinished: ($, { ok, reply, executedActions, runtime, error }) => {
      if (!ok) {
        return $.evolve({
          chatSending: false,
          chatError: error ?? 'Fond coach could not reply. Try again.',
        });
      }
      const entry: Types.AgentChatEntry = {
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
        chatMessages: [...$.model.chatMessages, entry],
        nextChatSeq: $.model.nextChatSeq + 1,
      });
      return Array.isReadonlyArrayNonEmpty(executedActions)
        ? next.run(LoadFondGroups.make({ spaceId: SPACE_ID }))
        : next;
    },
    ClearedChat: ($) =>
      $.evolve({ ...Helpers.EMPTY_PHOTO, chatMessages: [], chatDraft: '', chatError: null }),
  },
  view: (h, model) => {
    const mode = model.sheetMode === 'closed' ? 'menu' : model.sheetMode;
    const isMenu = mode === 'menu';
    const { selectedReceiptCount } = Logic.deriveQuickActionsContext(
      model,
      h.queries,
      h.props.activeProfileId,
    );
    const body = () => {
      if (mode === 'track-meal') {
        return QuickActionsSheets.renderTrackMealSheet(h, model, sheetHandlers);
      }
      if (mode === 'add-groceries') {
        return QuickActionsSheets.renderAddGroceriesSheet(
          h,
          model,
          selectedReceiptCount,
          sheetHandlers,
        );
      }
      return mode === 'agent-chat'
        ? QuickActionsChat.renderAgentChatSheet(h, model, sheetHandlers)
        : QuickActionsChat.renderQuickActionsMenu(h, sheetHandlers);
    };

    return NativeDrawer.drawer<NativeMessage, View.Requirements<ReturnType<typeof body>>>(h, {
      key: 'quick-actions-drawer',
      open: h.props.open,
      direction: 'bottom',
      ...(isMenu ? {} : { snapPoints: [0.95] }),
      onOpenChange: (open) => (open ? undefined : Types.QuickActionsMessage.ClosedSheet()),
      view: (d) => h.view.children(d.content()?.children(body())),
    });
  },
}).pipe(
  Component.provide(Layer.mergeAll(Commands.QuickActionsCommandsLayer, CapturePhotoCommand.layer)),
);
