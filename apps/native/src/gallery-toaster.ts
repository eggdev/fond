import * as Native from '@effect/ui-native/Native';
import * as GalleryToastTones from '@repo/application/ui/gallery-toast-tones';
import { button } from '@repo/design-system/ui/native/button';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { toaster } from '@repo/design-system/ui/native/toaster';
import type { ToasterHost, ToasterParts } from '@repo/design-system/ui/native/toaster';
import * as ToastStore from '@repo/design-system/ui/toast-store';
import { Effect, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

const kinds = [
  'show',
  'destructive',
  'action',
  'title',
  'rich',
  'view',
  'background',
  'success',
  'error',
  'promise',
  'dismiss',
] as const;
type Kind = (typeof kinds)[number];
const Message = UiSchema.TaggedEnum({ Raise: { kind: Schema.Literals(kinds) } });
const LONG = 30_000;

/** Each button raises one toast, as the original demo does. */
const raiseByKind: globalThis.Record<Kind, () => unknown> = {
  show: () =>
    ToastStore.toast({
      title: 'Scheduled: Catch up',
      description: 'Friday, February 10, 2023 at 5:57 PM',
    }),
  destructive: () =>
    ToastStore.toast({
      variant: 'destructive',
      title: 'Uh oh! Something went wrong.',
      description: 'There was a problem with your request.',
    }),
  action: () =>
    ToastStore.toast({
      title: 'Undo available',
      description: 'Your changes were saved.',
      action: { altText: 'Undo the change', label: 'Undo' },
    }),
  title: () => ToastStore.toast({ title: 'Title only' }),
  rich: () =>
    ToastStore.toast<ToasterHost, ToasterParts>({
      title: (h) =>
        h.text
          .style({ color: h.reads.theme.fg, fontSize: 14, fontWeight: '700' })
          .children('Build finished'),
      description: (h) =>
        h.text
          .style({ color: h.reads.theme.fg, fontSize: 12, fontFamily: 'Menlo' })
          .children('Deployed v2.4.1 to production'),
    }),
  view: () =>
    ToastStore.toast<ToasterHost, ToasterParts>({
      title: 'File shared',
      description: 'Anyone with the link can view it.',
      action: (h, t) =>
        t
          .action({ altText: 'Open the file' })
          .style({ backgroundColor: h.reads.theme.accent, borderWidth: 0 })
          .children(h.text.style({ color: h.reads.theme.onAccent, fontSize: 14 }).children('Open')),
    }),
  background: () =>
    ToastStore.toast({
      title: 'Background toast',
      description: 'Announced politely.',
      type: 'background',
      duration: LONG,
    }),
  success: () => ToastStore.toast.success(GalleryToastTones.toastToneCopy.saved),
  error: () => ToastStore.toast.error(GalleryToastTones.toastToneCopy.failed),
  promise: () =>
    ToastStore.toast.promise(GalleryToastTones.simulatedUpload(), {
      loading: GalleryToastTones.toastToneCopy.uploading,
      success: GalleryToastTones.toastToneCopy.uploaded,
      error: GalleryToastTones.toastToneCopy.refused,
    }),
  dismiss: () => ToastStore.dismissToast(),
};

const raise = (kind: Kind) => raiseByKind[kind]();

const run = Command.make('ToastDemoRaise', { args: { kind: Schema.Literals(kinds) } }, ({ kind }) =>
  Effect.sync(() => raise(kind)).pipe(Effect.as(Component.noop)),
);
const labels: ReadonlyArray<readonly [Kind, string]> = [
  ['show', 'Show toast'],
  ['destructive', 'Destructive'],
  ['action', 'With action'],
  ['title', 'Title only'],
  ['rich', 'Rich content'],
  ['view', 'Action view'],
  ['background', 'Background'],
  ['success', 'Success'],
  ['error', 'Error'],
  ['promise', 'Promise'],
  ['dismiss', 'Dismiss'],
];

const Demo = Native.component({
  name: 'ToastGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Message,
}).make({
  init: () => null,
  update: { Raise: ($, { kind }) => $.run(run.make({ kind })) },
  view: (h) =>
    h.view.style({ gap: 24 }).children(
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
        .children(
          labels.map(([kind, label]) =>
            button(h, { variant: 'outline', label, onPress: Message.Raise({ kind }) }).key(
              `raise-${kind}`,
            ),
          ),
        ),
      h.text
        .style({ color: h.reads.theme.fgMuted, fontSize: 14, lineHeight: 20 })
        .children('Toasts appear at the top of the box below. Swipe one to the right to close it.'),
      // The viewport positions inside this box; an app mounts the Toaster last in its root view.
      h.view
        .style({
          height: 420,
          borderWidth: 1,
          borderColor: h.reads.theme.line,
          borderRadius: 8,
        })
        .children(toaster(h, { visibleToasts: 3 })),
    ),
});

export function toasterDemo<M>(h: ThemedH<M>) {
  return Demo(h, {});
}
