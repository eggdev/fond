import * as GalleryToastTones from '@repo/application/ui/gallery-toast-tones';
import * as ToastStore from '@repo/design-system/ui/toast-store';
import { button } from '@repo/design-system/ui/web/button';
import { toaster } from '@repo/design-system/ui/web/toaster';
import type { ToasterHost, ToasterParts } from '@repo/design-system/ui/web/toaster';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const styles = stylex.create({
  /** `flex flex-col gap-6`. */
  column: { display: 'flex', flexDirection: 'column', gap: 24 },
  /** `flex flex-wrap gap-2`. */
  row: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  /** `text-sm text-muted-foreground`. */
  note: { margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
  /** `flex items-center gap-2`. */
  inline: { display: 'flex', alignItems: 'center', gap: 8 },
  /** `font-mono text-xs`. */
  mono: { margin: 0, fontFamily: 'var(--font-mono)', fontSize: 12, lineHeight: '16px' },
  /** `rounded bg-muted px-1`. */
  code: { borderRadius: 4, backgroundColor: 'var(--surface)', paddingInline: 4 },
  /** `bg-primary text-primary-foreground hover:bg-primary/90`. */
  primary: { backgroundColor: 'var(--accent)', color: 'var(--on-accent)' },
});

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
        h.span
          .class(stylex.props(styles.inline).className)
          .children(h.el('strong').children('Build'), ' finished'),
      description: (h) =>
        h.p
          .class(stylex.props(styles.mono).className)
          .children(
            'Deployed ',
            h.el('code').attr('class', stylex.props(styles.code).className).children('v2.4.1'),
            ' to production',
          ),
    }),
  view: () =>
    ToastStore.toast<ToasterHost, ToasterParts>({
      title: 'File shared',
      description: 'Anyone with the link can view it.',
      action: (_h, t) =>
        t
          .action({
            altText: 'Open the file',
            className: stylex.props(styles.primary).className,
          })
          .children('Open'),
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

const Demo = Html.component({
  name: 'ToastDemo',
  model: Schema.Null,
  message: Message,
}).make({
  init: () => null,
  update: { Raise: ($, { kind }) => $.run(run.make({ kind })) },
  view: (h) =>
    h.div
      .class(stylex.props(styles.column).className)
      .children(
        h.div
          .class(stylex.props(styles.row).className)
          .children(
            labels.map(([kind, label]) =>
              button(h, { variant: 'outline', label, onPress: Message.Raise({ kind }) }),
            ),
          ),
        h.p.class(stylex.props(styles.note).className).children('Toasts appear in the corner.'),
        toaster(h, { visibleToasts: 3 }),
      ),
});

export function toasterDemo<M>(h: Html.H<M>) {
  return Demo(h, {});
}
