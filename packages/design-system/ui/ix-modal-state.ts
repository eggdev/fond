import type { IxModalOptions } from '@repo/design-system/ui/ix-modal-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export type IxModalDismissReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'close-press'
  | 'focus-out'
  | 'close-watcher';

export const ixModalMessage = UiSchema.TaggedEnum({
  DismissRequested: { reason: Schema.String },
  Shown: {},
});

export const ixModalEvent = UiSchema.TaggedEnum({
  CloseRequested: {},
});

export const ixModalSpec = {
  name: 'IxModal',
  props: Schema.Struct({
    open: Schema.Boolean,
    closeOnEscape: Schema.Boolean,
    closeOnBackdrop: Schema.Boolean,
    lockScroll: Schema.Boolean,
    initialFocus: Schema.String,
  }),
  model: Schema.Null,
  message: ixModalMessage,
  events: ixModalEvent,
} as const;

export function ixModalDefaults<M, C>(options: IxModalOptions<M, C>) {
  return {
    showClose: options.showClose ?? true,
    closeLabel: options.closeLabel ?? 'Close',
    closeOnEscape: options.closeOnEscape ?? true,
    closeOnBackdrop: options.closeOnBackdrop ?? true,
    lockScroll: options.lockScroll ?? true,
    initialFocus: options.initialFocus ?? '',
    maxWidth: options.maxWidth ?? 460,
    maxHeight: options.maxHeight ?? '85dvh',
  } as const;
}

export function shouldDismissIxModal(
  reason: string,
  props: { readonly closeOnEscape: boolean; readonly closeOnBackdrop: boolean },
): boolean {
  if (reason === 'escape-key' || reason === 'close-watcher') {
    return props.closeOnEscape;
  }
  if (reason === 'outside-press') {
    return props.closeOnBackdrop;
  }
  return true;
}
