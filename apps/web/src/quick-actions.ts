import { LoadFondGroups } from '@features/fond/model/load-fond-groups';
import { ParseMealPhoto } from '@features/fond/model/parse-meal-photo';
import { ParseReceiptPhoto } from '@features/fond/model/parse-receipt-photo';
import * as QuickActionsCommands from '@features/fond/model/quick-actions-commands';
import * as Helpers from '@features/fond/model/quick-actions-helpers';
import * as QuickActionsLogic from '@features/fond/model/quick-actions-logic';
import * as Types from '@features/fond/model/quick-actions-types';
import * as Access from '@repo/access/contract/access';
import { button } from '@repo/design-system/ui/web/button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { Array, Effect, Schema, Stream } from 'effect';
import { Command, Component, Subscription, UiSchema } from 'effect/ui';
import { Html, HtmlSubscription } from 'effect/ui/html';
import { Camera, ImagePlus } from 'lucide';

import * as ChatViews from '@/src/quick-actions-chat';
import * as QuickActionsMount from '@/src/quick-actions-mount';
import * as ActionViews from '@/src/quick-actions-views';

const SPACE_ID = Access.generalSpaceId;
const READ_IMAGE_ERROR = 'Could not read image. Pick another photo and try again.';

const PhotoFields = {
  base64: Schema.String,
  mimeType: Schema.String,
  previewUri: Schema.String,
  label: Schema.String,
};
const PhotoPickOutcome = UiSchema.TaggedEnum({
  Selected: PhotoFields,
  Cancelled: {},
  Failed: { error: Schema.String },
});
type PhotoPickOutcomeType = typeof PhotoPickOutcome.Type;

function decodeSelectedFile(file: File): Promise<PhotoPickOutcomeType> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.addEventListener(
      'load',
      () => {
        if (typeof reader.result !== 'string') {
          resolve(PhotoPickOutcome.Failed({ error: READ_IMAGE_ERROR }));
          return;
        }
        const commaIndex = reader.result.indexOf(',');
        resolve(
          PhotoPickOutcome.Selected({
            base64: commaIndex === -1 ? reader.result : reader.result.slice(commaIndex + 1),
            mimeType: file.type || 'image/jpeg',
            previewUri: reader.result,
            label: file.name || 'Selected photo',
          }),
        );
      },
      { once: true },
    );
    reader.addEventListener(
      'error',
      () => resolve(PhotoPickOutcome.Failed({ error: READ_IMAGE_ERROR })),
      {
        once: true,
      },
    );
    reader.readAsDataURL(file);
  });
}

function openBrowserImagePicker(): Promise<PhotoPickOutcomeType> {
  if (typeof document === 'undefined') {
    return Promise.resolve(PhotoPickOutcome.Cancelled());
  }
  return new Promise((resolve) => {
    const fileEl = document.createElement('input');
    fileEl.type = 'file';
    fileEl.accept = 'image/*';
    fileEl.className = 'sr-only';
    fileEl.tabIndex = -1;
    fileEl.setAttribute('aria-hidden', 'true');
    let settled = false;
    const finish = (outcome: PhotoPickOutcomeType) => {
      if (!settled) {
        settled = true;
        fileEl.remove();
        resolve(outcome);
      }
    };
    fileEl.addEventListener('cancel', () => finish(PhotoPickOutcome.Cancelled()), { once: true });
    fileEl.addEventListener(
      'change',
      () => {
        const file = fileEl.files?.[0];
        if (!file) {
          finish(PhotoPickOutcome.Cancelled());
          return;
        }
        const handleFile = async () => finish(await decodeSelectedFile(file));
        void handleFile();
      },
      { once: true },
    );
    document.body.append(fileEl);
    fileEl.click();
  });
}

/** Triggers a browser file/camera image picker and returns base64 + data URI. */
export class PickWebPhoto extends Command.Service<PickWebPhoto>()('web/PickWebPhoto', {
  success: PhotoPickOutcome,
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.succeed(() => Effect.promise(() => openBrowserImagePicker())),
  );
}

const PhotoPickerMessage = UiSchema.TaggedEnum({
  Clicked: {},
  Resolved: { outcome: PhotoPickOutcome },
});
const PhotoPickerEvents = UiSchema.TaggedEnum({
  Picked: PhotoFields,
  Failed: { error: Schema.String },
});

const WebPhotoPicker = Html.component({
  name: 'WebPhotoPicker',
  props: Schema.Struct({
    label: Schema.optional(Schema.String),
    accessibleName: Schema.optional(Schema.String),
    composerMode: Schema.Boolean,
    disabled: Schema.Boolean,
  }),
  model: Schema.Null,
  message: PhotoPickerMessage,
  events: PhotoPickerEvents,
})
  .make({
    init: () => null,
    update: {
      Clicked: ($) =>
        $.run(
          PickWebPhoto.make().pipe(
            Command.map((outcome) => PhotoPickerMessage.Resolved({ outcome })),
          ),
        ),
      Resolved: ($, { outcome }) => {
        if (outcome._tag === 'Selected') {
          return $.emit(
            PhotoPickerEvents.Picked({
              base64: outcome.base64,
              mimeType: outcome.mimeType,
              previewUri: outcome.previewUri,
              label: outcome.label,
            }),
          );
        }
        return outcome._tag === 'Failed'
          ? $.emit(PhotoPickerEvents.Failed({ error: outcome.error }))
          : $.model;
      },
    },
    view: (h) =>
      h.props.composerMode
        ? iconButton(h, {
            variant: 'ghost',
            size: 'sm',
            ariaLabel: h.props.accessibleName ?? 'Attach photo',
            disabled: h.props.disabled,
            onPress: PhotoPickerMessage.Clicked(),
          }).children(uiIcon(h, { icon: ImagePlus, size: 16 }))
        : button(h, {
            ...(h.props.label === undefined ? {} : { label: h.props.label }),
            ...(h.props.accessibleName === undefined
              ? {}
              : { accessibleName: h.props.accessibleName }),
            icon: Camera,
            variant: 'secondary',
            size: 'sm',
            disabled: h.props.disabled,
            onPress: PhotoPickerMessage.Clicked(),
          }),
  })
  .pipe(Component.provide(PickWebPhoto.layer));

function photoErrorMessage(
  mode: Types.QuickActionSheetModeType,
  error: string,
): Types.QuickActionsMessageType {
  if (mode === 'track-meal') {
    return Types.QuickActionsMessage.MealParseFinished({
      ok: false,
      meal: null,
      savedMealId: null,
      runtime: null,
      error,
    });
  }
  if (mode === 'add-groceries') {
    return Types.QuickActionsMessage.ReceiptParseFinished({
      ok: false,
      store: null,
      items: [],
      savedCount: 0,
      runtime: null,
      error,
    });
  }
  return Types.QuickActionsMessage.AgentChatFinished({
    ok: false,
    reply: '',
    executedActions: [],
    model: null,
    runtime: null,
    error,
  });
}

function photoButtonFor(
  h: Html.H<Types.QuickActionsMessageType>,
  mode: Types.QuickActionSheetModeType,
  props: {
    readonly label?: string;
    readonly accessibleName?: string;
    readonly composerMode: boolean;
    readonly disabled: boolean;
  },
) {
  return WebPhotoPicker(h, {
    key: `photo-picker-${mode}`,
    props,
    onEmit: {
      Picked: (photo) => Types.QuickActionsMessage.SelectedPhoto(photo),
      Failed: ({ error }) => photoErrorMessage(mode, error),
    },
  });
}

export const WebQuickActions = Html.component({
  ...QuickActionsLogic.quickActionsDefinition,
  name: 'WebQuickActions',
  props: Schema.Struct({ activeProfileId: Schema.optional(Schema.String), openSeq: Schema.Number }),
})
  .make({
    init: ($) =>
      $.set(Helpers.loadInitialChatModel())
        .run(LoadFondGroups.make({ spaceId: SPACE_ID }))
        .run(QuickActionsCommands.LoadSignedInHint.make({})),
    update: {
      ...QuickActionsLogic.quickActionsLogic.update,
      SelectedPhoto: ($, payload) => {
        const photoPatch = Helpers.selectedPhotoPatch(payload);
        const ctx = QuickActionsLogic.deriveQuickActionsContext(
          $.model,
          $.queries,
          $.props.activeProfileId,
        );
        if ($.model.sheetMode === 'track-meal' && !$.model.mealParsing) {
          return $.evolve({ ...photoPatch, mealParsing: true, mealSuccess: null }).run(
            ParseMealPhoto.make({
              spaceId: SPACE_ID,
              profileId: ctx.activeProfileId,
              date: ctx.todayDate,
              mealSlot: $.model.mealSlot,
              note: $.model.mealNote.trim(),
              imageBase64: payload.base64,
              mimeType: payload.mimeType,
              autoSave: $.model.mealAutoSave,
            }),
          );
        }
        if ($.model.sheetMode === 'add-groceries' && !$.model.receiptParsing) {
          return $.evolve({ ...photoPatch, receiptParsing: true, receiptSuccess: null }).run(
            ParseReceiptPhoto.make({
              spaceId: SPACE_ID,
              addedBy: ctx.activeProfileId,
              note: $.model.receiptNote.trim(),
              imageBase64: payload.base64,
              mimeType: payload.mimeType,
              autoSave: false,
            }),
          );
        }
        return $.evolve(photoPatch);
      },
    },
    subscriptions: ({ model, props }) => [
      props.openSeq > 0 &&
        Subscription.make('web-quick-actions-open', props.openSeq, () =>
          Stream.make(Types.QuickActionsMessage.OpenedMenu()),
        ),
      model.sheetMode !== 'closed' &&
        HtmlSubscription.onDocument(
          'keydown',
          ({ key, composing }) =>
            key === 'Escape' && !composing ? Types.QuickActionsMessage.ClosedSheet() : undefined,
          { preventDefault: true },
        ),
    ],
    view: (h, model) => {
      if (model.sheetMode === 'closed') {
        return h.div.attr('hidden', '');
      }
      const ctx = QuickActionsLogic.deriveQuickActionsContext(
        model,
        h.queries,
        h.props.activeProfileId,
      );
      const profileName = ctx.activeProfile?.name ?? 'Household';
      const isChat = model.sheetMode === 'agent-chat';
      const hasMessages = Array.isReadonlyArrayNonEmpty(model.chatMessages);

      const body = (() => {
        if (model.sheetMode === 'track-meal') {
          return ActionViews.renderTrackMealView(
            h,
            model,
            ctx.recentMeals,
            photoButtonFor(h, 'track-meal', {
              label: 'Take / upload photo',
              composerMode: false,
              disabled: model.mealParsing,
            }),
          );
        }
        if (model.sheetMode === 'add-groceries') {
          return ActionViews.renderAddGroceriesView(
            h,
            model,
            ctx.selectedReceiptCount,
            photoButtonFor(h, 'add-groceries', {
              label: 'Take / upload receipt',
              composerMode: false,
              disabled: model.receiptParsing,
            }),
          );
        }
        if (isChat) {
          return ChatViews.renderAgentChatView(h, {
            model,
            activeProfileName: profileName,
            photoButton: photoButtonFor(h, 'agent-chat', {
              accessibleName: 'Attach photo',
              composerMode: true,
              disabled: model.chatSending,
            }),
          });
        }
        return ChatViews.renderMenuView(h, ctx.openShoppingCount);
      })();

      return h.div
        .class(
          'fixed inset-0 z-50 flex items-end justify-center bg-bg/70 p-3 pb-safe-sheet backdrop-blur-sm desktop:items-center desktop:pb-3',
        )
        .on('keydown', ({ key, composing }) =>
          key === 'Escape' && !composing ? Types.QuickActionsMessage.ClosedSheet() : undefined,
        )
        .children(
          h.div
            .attr('aria-hidden', 'true')
            .class('fixed inset-0')
            .on('click', Types.QuickActionsMessage.ClosedSheet()),
          h.div
            .attrs({
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': ChatViews.MODE_TITLES[model.sheetMode],
              tabindex: '-1',
            })
            .onMount(QuickActionsMount.quickActionsDialogMount({ mode: model.sheetMode }))
            .class(
              isChat
                ? 'relative z-10 flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-surface border border-line bg-surface shadow-raised'
                : 'relative z-10 flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-surface border border-line bg-surface-raised shadow-raised',
            )
            .children(
              ChatViews.renderSheetHeader(h, {
                mode: model.sheetMode,
                profileName,
                openShoppingCount: ctx.openShoppingCount,
                hasMessages,
              }),
              isChat
                ? h.div.class('flex min-h-0 flex-1 flex-col overflow-hidden').children(body)
                : h.div
                    .class('min-h-0 flex-1 overflow-y-auto overscroll-contain p-4')
                    .children(body),
            ),
        );
    },
  })
  .pipe(Component.provide(QuickActionsCommands.QuickActionsCommandsLayer));
