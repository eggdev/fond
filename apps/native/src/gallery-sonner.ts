import * as Native from '@effect/ui-native/Native';
import { button } from '@repo/design-system/ui/native/button';
import { sonner } from '@repo/design-system/ui/native/sonner';
import type { SonnerHost } from '@repo/design-system/ui/native/sonner';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as SonnerState from '@repo/design-system/ui/sonner-state';
import * as SonnerStore from '@repo/design-system/ui/sonner-store';
import { Effect, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

const kinds = [
  'default',
  'pinned',
  'success',
  'error',
  'action',
  'loading',
  'info',
  'rich',
  'custom',
  'buttons',
  'warning',
  'close',
  'dismiss',
] as const;
type Kind = (typeof kinds)[number];
const Message = UiSchema.TaggedEnum({ Raise: { kind: Schema.Literals(kinds) } });
const PINNED = { duration: 30_000 } as const;

/** One piece of text in the toast's own color. */
const words = (h: SonnerHost, text: string, style: object = {}) =>
  h.text.style({ color: h.reads.theme.bg, fontSize: 13, ...style }).children(text);

/** Each button raises one toast, as the library's own demo does. */
const raiseByKind: globalThis.Record<Kind, () => unknown> = {
  default: () => SonnerStore.toast('Event has been created'),
  pinned: () => SonnerStore.toast('Pinned', PINNED),
  success: () =>
    SonnerStore.toast.success('Saved', { description: 'Your changes were saved.', ...PINNED }),
  error: () =>
    SonnerStore.toast.error('Something went wrong', {
      description: 'There was a problem with your request.',
      ...PINNED,
    }),
  action: () =>
    SonnerStore.toast('File deleted', {
      description: 'Monday, January 3rd at 6:00pm',
      ...PINNED,
      action: { label: 'Undo' },
    }),
  loading: () => SonnerStore.toast.loading('Uploading'),
  info: () => SonnerStore.toast.info('Heads up', PINNED),
  rich: () =>
    SonnerStore.toast((h: SonnerHost) => words(h, 'Rich title', { fontWeight: '700' }), {
      description: (h: SonnerHost) => words(h, 'Italic description', { fontStyle: 'italic' }),
      icon: (h: SonnerHost) => words(h, '*'),
      ...PINNED,
    }),
  custom: () =>
    SonnerStore.toast.custom(
      (id) => (h: SonnerHost) =>
        h.view
          .style({
            width: '100%',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: 16,
            borderWidth: 1,
            borderColor: h.reads.theme.line,
            borderRadius: 8,
            backgroundColor: h.reads.theme.bg,
          })
          .children(
            h.text.style({ color: h.reads.theme.fg, fontSize: 14 }).children('Custom toast'),
            button(h, {
              variant: 'outline',
              size: 'sm',
              label: 'Dismiss custom',
              onPress: SonnerState.SonnerMessage.Dismissed({ id }),
            }),
          ),
      PINNED,
    ),
  buttons: () =>
    SonnerStore.toast('Element buttons', {
      description: 'Both drawn by the caller.',
      ...PINNED,
      action: (h: SonnerHost) =>
        button(h, {
          size: 'sm',
          label: 'Retry',
          onPress: SonnerState.SonnerMessage.Dismissed({ id: undefined }),
        }),
      cancel: (h: SonnerHost) => button(h, { variant: 'outline', size: 'sm', label: 'Skip' }),
    }),
  warning: () => SonnerStore.toast.warning('Careful', PINNED),
  close: () => SonnerStore.toast('With close', { closeButton: true, ...PINNED }),
  dismiss: () => SonnerStore.toast.dismiss(),
};

const raise = (kind: Kind) => raiseByKind[kind]();

const run = Command.make(
  'SonnerDemoRaise',
  { args: { kind: Schema.Literals(kinds) } },
  ({ kind }) => Effect.sync(() => raise(kind)).pipe(Effect.as(Component.noop)),
);
const labels: ReadonlyArray<readonly [Kind, string]> = [
  ['default', 'Default'],
  ['pinned', 'Pinned'],
  ['success', 'Success'],
  ['error', 'Error'],
  ['action', 'With action'],
  ['loading', 'Loading'],
  ['info', 'Info'],
  ['rich', 'Rich toast'],
  ['custom', 'Custom'],
  ['buttons', 'Element buttons'],
  ['warning', 'Warning'],
  ['close', 'With close'],
  ['dismiss', 'Dismiss all'],
];

const Demo = Native.component({
  name: 'SonnerGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Message,
}).make({
  init: () => null,
  update: { Raise: ($, { kind }) => $.run(run.make({ kind })) },
  view: (h) =>
    h.view.style({ gap: 24 }).children(
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
        labels.map(([kind, label]) =>
          button(h, {
            variant: 'outline',
            label,
            onPress: Message.Raise({ kind }),
          }).key(`raise-${kind}`),
        ),
      ),
      h.text
        .style({ color: h.reads.theme.fgMuted, fontSize: 14, lineHeight: 20 })
        .children(
          'Toasts appear in the corner of the box below. Tap the stack to open it, and swipe a toast away.',
        ),
      // Toasts position inside this box; an app mounts the Toaster last in its root view.
      h.view
        .style({
          height: 420,
          borderWidth: 1,
          borderColor: h.reads.theme.line,
          borderRadius: 8,
        })
        .children(
          sonner(h, {
            icons: {
              info: (host: SonnerHost) => words(host, 'i', { fontSize: 14 }),
              warning: null,
              loading: (host: SonnerHost) => words(host, '...', { fontSize: 12 }),
              close: (host: SonnerHost) => words(host, 'x', { fontSize: 12 }),
            },
          }),
        ),
    ),
});

export function sonnerDemo<M>(h: ThemedH<M>) {
  return Demo(h, {});
}
