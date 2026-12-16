import * as SonnerState from '@repo/design-system/ui/sonner-state';
import * as SonnerStore from '@repo/design-system/ui/sonner-store';
import { button } from '@repo/design-system/ui/web/button';
import { sonner } from '@repo/design-system/ui/web/sonner';
import type { SonnerHost } from '@repo/design-system/ui/web/sonner';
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
  /** `text-sm` and `text-xs`, the sizes of the custom icons. */
  small: { fontSize: 14, lineHeight: '20px' },
  /** `flex items-center gap-2`. */
  inline: { display: 'flex', alignItems: 'center', gap: 8 },
  auto: { marginLeft: 'auto' },
  tiny: { fontSize: 12, lineHeight: '16px' },
  /** `flex w-[356px] items-center justify-between gap-3 rounded-lg border bg-background p-4 text-sm shadow-lg`. */
  custom: {
    display: 'flex',
    /* The original's card measures 358 points across, with a 2 point border. */
    width: 358,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 16,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--line)',
    borderRadius: 8,
    backgroundColor: 'var(--bg)',
    color: 'var(--fg)',
    boxSizing: 'border-box',
    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 10%), 0 4px 6px -4px rgb(0 0 0 / 10%)',
    fontFamily: 'var(--font-sans)',
    fontSize: 14,
    fontWeight: 400,
    lineHeight: '20px',
  },
  bold: { fontWeight: 700 },
  italic: { fontStyle: 'italic' },
});

/** `rounded-md border px-2 py-1 text-xs`: the demo's own small button, in place of the Button's size. */
const mini = {
  height: '26px',
  paddingBlock: '4px',
  paddingInline: '8px',
  borderRadius: '6px',
  fontSize: '12px',
  lineHeight: '16px',
  fontWeight: '400',
  boxShadow: 'none',
  backgroundColor: 'transparent',
  color: 'inherit',
  borderColor: 'var(--line)',
} as const;
/** `rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground`. */
const primary = {
  ...mini,
  height: '24px',
  backgroundColor: 'var(--accent)',
  color: 'var(--on-accent)',
} as const;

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
const Message = UiSchema.TaggedEnum({ Raise: { kind: Schema.Literals(kinds) } });
const PINNED = { duration: 30_000 } as const;

/** Each button raises one toast, as the library's own demo does. */
const raiseByKind: globalThis.Record<(typeof kinds)[number], () => unknown> = {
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
    SonnerStore.toast(
      (h: SonnerHost) =>
        h.span
          .class(stylex.props(styles.inline).className)
          .children(
            h.el('b').attr('class', stylex.props(styles.bold).className).children('Rich'),
            ' title',
          ),
      {
        description: (h: SonnerHost) =>
          h
            .el('i')
            .attr('class', stylex.props(styles.italic).className)
            .children('Italic description'),
        icon: (h: SonnerHost) => h.span.class(stylex.props(styles.small).className).children('*'),
        ...PINNED,
      },
    ),
  custom: () =>
    SonnerStore.toast.custom(
      (id) => (h: SonnerHost) =>
        h.div.class(stylex.props(styles.custom).className).children(
          h.span.children('Custom toast'),
          button(h, {
            variant: 'outline',
            size: 'sm',
            label: 'Dismiss custom',
            onPress: SonnerState.SonnerMessage.Dismissed({ id }),
          }).style(mini),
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
          className: stylex.props(styles.auto).className,
          onPress: SonnerState.SonnerMessage.Dismissed({ id: undefined }),
        }).style(primary),
      cancel: (h: SonnerHost) =>
        button(h, { variant: 'outline', size: 'sm', label: 'Skip' }).style(mini),
    }),
  warning: () => SonnerStore.toast.warning('Careful', PINNED),
  close: () => SonnerStore.toast('With close', { closeButton: true, ...PINNED }),
  dismiss: () => SonnerStore.toast.dismiss(),
};

const raise = (kind: (typeof kinds)[number]) => raiseByKind[kind]();

const run = Command.make(
  'SonnerDemoRaise',
  { args: { kind: Schema.Literals(kinds) } },
  ({ kind }) => Effect.sync(() => raise(kind)).pipe(Effect.as(Component.noop)),
);
const labels: ReadonlyArray<readonly [(typeof kinds)[number], string]> = [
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

const Demo = Html.component({
  name: 'SonnerDemo',
  model: Schema.Null,
  message: Message,
}).make({
  init: () => null,
  update: { Raise: ($, { kind }) => $.run(run.make({ kind })) },
  view: (h) =>
    h.div.class(stylex.props(styles.column).className).children(
      h.div
        .class(stylex.props(styles.row).className)
        .children(
          labels.map(([kind, label]) =>
            button(h, { variant: 'outline', label, onPress: Message.Raise({ kind }) }),
          ),
        ),
      h.p.class(stylex.props(styles.note).className).children('Toasts appear in the corner.'),
      sonner(h, {
        icons: {
          info: (host: SonnerHost) =>
            host.span.class(stylex.props(styles.small).className).children('i'),
          warning: null,
          loading: (host: SonnerHost) =>
            host.span.class(stylex.props(styles.tiny).className).children('...'),
          close: (host: SonnerHost) =>
            host.span.class(stylex.props(styles.tiny).className).children('x'),
        },
      }),
    ),
});

export function sonnerDemo<M>(h: Html.H<M>) {
  return Demo(h, {});
}
