import * as SonnerGeometry from '@repo/design-system/ui/sonner-geometry';
import type { SonnerHeight } from '@repo/design-system/ui/sonner-geometry';
import type {
  SonnerId,
  SonnerToast,
  SonnerToasterOptions,
} from '@repo/design-system/ui/sonner-options';
import * as SonnerStore from '@repo/design-system/ui/sonner-store';
import { Clock, Effect, Queue, Schema, Stream } from 'effect';
import { Command, Component, Subscription, UiSchema } from 'effect/ui';

type Options = SonnerToasterOptions;
const toastSchema = Schema.declare(
  (value): value is SonnerToast => typeof value === 'object' && value !== null && 'id' in value,
);
const optionsSchema = Schema.declare(
  (value): value is Options => typeof value === 'object' && value !== null,
);
const callbackSchema = Schema.declare((value): value is () => void => typeof value === 'function');
const idSchema = Schema.Union([Schema.Number, Schema.String]);
const directionSchema = Schema.Literals(['left', 'right', 'up', 'down']);
const positionSchema = Schema.Literals([
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
  'top-center',
  'bottom-center',
]);
const entrySchema = Schema.Struct({
  toast: toastSchema,
  /** Counts each time a toast with the same id replaces the content. */
  rev: Schema.Number,
  mounted: Schema.Boolean,
  removed: Schema.Boolean,
  swiping: Schema.Boolean,
  swipeOut: Schema.Boolean,
  isSwiped: Schema.Boolean,
  swipeDirection: Schema.NullOr(directionSchema),
  swipeX: Schema.Number,
  swipeY: Schema.Number,
  initialHeight: Schema.Number,
  offsetBeforeRemove: Schema.Number,
  /** Milliseconds the toast has left before it closes by itself. */
  remaining: Schema.Number,
});
export type SonnerEntry = typeof entrySchema.Type;

export const SonnerMessage = UiSchema.TaggedEnum({
  Published: { toast: toastSchema },
  /** The store dismissed one toast, or every toast when there is no id. */
  Dismissed: { id: Schema.UndefinedOr(idSchema) },
  Mounted: { id: idSchema },
  Measured: { id: idSchema, height: Schema.Number, initial: Schema.Boolean },
  /** `auto` runs `onAutoClose`, `dismiss` runs `onDismiss`, `quiet` runs neither. */
  Closed: { id: idSchema, reason: Schema.Literals(['auto', 'dismiss', 'quiet']) },
  /** The close button: a loading or fixed toast ignores it. */
  PressedClose: { id: idSchema },
  Removed: { id: idSchema },
  Expanded: { expanded: Schema.Boolean },
  Interacting: { interacting: Schema.Boolean },
  Hidden: { hidden: Schema.Boolean },
  Tick: { elapsed: Schema.Number },
  SwipeStart: { id: idSchema },
  SwipeMove: { id: idSchema, x: Schema.Number, y: Schema.Number },
  SwipeCancel: { id: idSchema },
  SwipedAway: { id: idSchema, direction: directionSchema },
});

export const sonnerSpec = {
  name: 'DesignSystemSonner',
  props: Schema.Struct({ options: optionsSchema }),
  model: Schema.Struct({
    entries: Schema.Array(entrySchema),
    heights: Schema.Array(
      Schema.Struct({
        toastId: idSchema,
        height: Schema.Number,
        position: Schema.UndefinedOr(positionSchema),
      }),
    ),
    expanded: Schema.Boolean,
    interacting: Schema.Boolean,
    hidden: Schema.Boolean,
  }),
  message: SonnerMessage,
} as const;
type Props = typeof sonnerSpec.props.Type;
type Model = typeof sonnerSpec.model.Type;
type Update = Component.Update<Model, typeof SonnerMessage.Type, never, Props>;

const callback = Command.make('SonnerCallback', { args: { run: callbackSchema } }, ({ run }) =>
  Effect.sync(run).pipe(Effect.as(Component.noop)),
);

export const durationOf = (toast: SonnerToast, options: Options) =>
  toast.duration ||
  options.toastOptions?.duration ||
  options.duration ||
  SonnerGeometry.sonner.lifetime;
/** A loading toast waits for its promise, and an infinite one never closes. */
const timed = (entry: SonnerEntry, options: Options) =>
  !entry.removed &&
  entry.toast.type !== 'loading' &&
  Number.isFinite(durationOf(entry.toast, options));
/** The clock waits while the stack is open, pressed, swiped or hidden. */
const paused = (model: Model) =>
  model.expanded ||
  model.interacting ||
  model.hidden ||
  model.entries.some((entry) => entry.swiping);
const clockRuns = (model: Model, options: Options) =>
  !paused(model) && model.entries.some((entry) => timed(entry, options));

const entryOf = (toast: SonnerToast, options: Options): SonnerEntry => ({
  toast,
  rev: 0,
  mounted: false,
  removed: false,
  swiping: false,
  swipeOut: false,
  isSwiped: false,
  swipeDirection: null,
  swipeX: 0,
  swipeY: 0,
  initialHeight: 0,
  offsetBeforeRemove: 0,
  remaining: durationOf(toast, options),
});

/** The stack stays shut with one toast or none. */
const settled = ($: Update, entries: ReadonlyArray<SonnerEntry>, heights = $.model.heights) =>
  $.evolve({
    entries,
    heights,
    expanded: entries.length <= 1 ? false : $.model.expanded,
  });

/** The offset a toast has now: the heights of the toasts in front of it and the gaps. */
export const toastOffset = (model: Model, toast: SonnerToast, options: Options) =>
  SonnerGeometry.sonnerOffset(
    toast.id,
    model.heights.filter((height) => height.position === toast.position),
    options.gap ?? SonnerGeometry.sonner.gap,
  );

type Leaving = {
  readonly reason: 'auto' | 'dismiss' | 'quiet';
  readonly patch?: Partial<SonnerEntry>;
};
/** `deleteToast`: the toasts start to leave, and their heights leave the list. */
function leave(
  $: Update,
  matches: (entry: SonnerEntry) => Leaving | undefined,
  entries: ReadonlyArray<SonnerEntry> = $.model.entries,
) {
  const calls: (() => void)[] = [];
  const gone = new Set<SonnerId>();
  const next = entries.map((entry) => {
    const leaving = entry.removed ? undefined : matches(entry);
    if (leaving === undefined) {
      return entry;
    }
    const { toast } = entry;
    const call = leaving.reason === 'auto' ? toast.onAutoClose : toast.onDismiss;
    if (leaving.reason !== 'quiet' && call) {
      calls.push(() => call(toast));
    }
    gone.add(toast.id);
    return {
      ...entry,
      ...leaving.patch,
      removed: true,
      offsetBeforeRemove: toastOffset($.model, toast, $.props.options),
    };
  });
  const step = settled(
    $,
    next,
    $.model.heights.filter((height) => !gone.has(height.toastId)),
  );
  return calls.length === 0
    ? step
    : step.run(
        callback.make({
          run: () => {
            for (const call of calls) {
              call();
            }
          },
        }),
      );
}

const patchEntry = ($: Update, id: SonnerId, patch: (entry: SonnerEntry) => Partial<SonnerEntry>) =>
  $.evolve({
    entries: $.model.entries.map((entry) =>
      entry.toast.id === id ? { ...entry, ...patch(entry) } : entry,
    ),
  });

/** The time between two ticks of the clock, from the Effect clock, so a test can set it. */
function clock(interval: number) {
  return Stream.unwrap(
    Clock.currentTimeMillis.pipe(
      Effect.map((start) => {
        let last = start;
        return Stream.tick(`${interval} millis`).pipe(
          Stream.mapEffect(() => Clock.currentTimeMillis),
          Stream.map((now) => {
            const elapsed = now - last;
            last = now;
            return SonnerMessage.Tick({ elapsed });
          }),
        );
      }),
    ),
  );
}

export const sonnerState = {
  init: (): Model => ({
    entries: [],
    heights: [],
    expanded: false,
    interacting: false,
    hidden: false,
  }),
  update: {
    Published: ($: Update, { toast }: { readonly toast: SonnerToast }) => {
      const { entries } = $.model;
      const existing = entries.find((entry) => entry.toast.id === toast.id);
      if (existing === undefined || existing.removed) {
        return settled($, [
          entryOf(toast, $.props.options),
          ...entries.filter((entry) => entry.toast.id !== toast.id),
        ]);
      }
      const merged = { ...existing.toast, ...toast };
      return settled(
        $,
        entries.map((entry) =>
          entry === existing
            ? {
                ...entry,
                toast: merged,
                rev: entry.rev + 1,
                remaining: durationOf(merged, $.props.options),
              }
            : entry,
        ),
      );
    },
    Dismissed: ($: Update, { id }: { readonly id: SonnerId | undefined }) =>
      leave($, (entry) =>
        id === undefined || entry.toast.id === id ? { reason: 'dismiss' } : undefined,
      ),
    Mounted: ($: Update, { id }: { readonly id: SonnerId }) =>
      patchEntry($, id, () => ({ mounted: true })),
    Measured: (
      $: Update,
      {
        id,
        height,
        initial,
      }: { readonly id: SonnerId; readonly height: number; readonly initial: boolean },
    ) => {
      const toast = $.model.entries.find((entry) => entry.toast.id === id)?.toast;
      const position = toast?.position;
      const known = $.model.heights.some((entry) => entry.toastId === id);
      const heights: ReadonlyArray<SonnerHeight> =
        known && !initial
          ? $.model.heights.map((entry) => (entry.toastId === id ? { ...entry, height } : entry))
          : [
              { toastId: id, height, position },
              ...$.model.heights.filter((entry) => entry.toastId !== id),
            ];
      // A toast that reports its height has drawn once, so it can enter.
      return patchEntry($, id, () => ({ initialHeight: height, mounted: true })).evolve({
        heights,
      });
    },
    Closed: (
      $: Update,
      { id, reason }: { readonly id: SonnerId; readonly reason: 'auto' | 'dismiss' | 'quiet' },
    ) => leave($, (entry) => (entry.toast.id === id ? { reason } : undefined)),
    PressedClose: ($: Update, { id }: { readonly id: SonnerId }) =>
      leave($, (entry) =>
        entry.toast.id === id && entry.toast.type !== 'loading' && entry.toast.dismissible !== false
          ? { reason: 'dismiss' }
          : undefined,
      ),
    Removed: ($: Update, { id }: { readonly id: SonnerId }) => {
      const { entries, heights } = $.model;
      return settled(
        $,
        entries.filter((entry) => entry.toast.id !== id),
        heights.filter((height) => height.toastId !== id),
      );
    },
    Expanded: ($: Update, { expanded }: { readonly expanded: boolean }) =>
      $.model.expanded === expanded || (expanded && $.model.entries.length <= 1)
        ? $.model
        : $.evolve({ expanded }),
    Interacting: ($: Update, { interacting }: { readonly interacting: boolean }) =>
      $.model.interacting === interacting ? $.model : $.evolve({ interacting }),
    Hidden: ($: Update, { hidden }: { readonly hidden: boolean }) =>
      $.model.hidden === hidden ? $.model : $.evolve({ hidden }),
    Tick: ($: Update, { elapsed }: { readonly elapsed: number }) => {
      if (paused($.model)) {
        return $.model;
      }
      const { options } = $.props;
      const entries = $.model.entries.map((entry) =>
        timed(entry, options) ? { ...entry, remaining: entry.remaining - elapsed } : entry,
      );
      return leave(
        $,
        (entry) => (timed(entry, options) && entry.remaining <= 0 ? { reason: 'auto' } : undefined),
        entries,
      );
    },
    SwipeStart: ($: Update, { id }: { readonly id: SonnerId }) =>
      patchEntry($, id, (entry) => ({
        swiping: true,
        offsetBeforeRemove: toastOffset($.model, entry.toast, $.props.options),
      })),
    SwipeMove: (
      $: Update,
      { id, x, y }: { readonly id: SonnerId; readonly x: number; readonly y: number },
    ) => patchEntry($, id, () => ({ swipeX: x, swipeY: y, isSwiped: x !== 0 || y !== 0 })),
    SwipeCancel: ($: Update, { id }: { readonly id: SonnerId }) =>
      patchEntry($, id, () => ({ swiping: false, isSwiped: false, swipeX: 0, swipeY: 0 })),
    SwipedAway: (
      $: Update,
      {
        id,
        direction,
      }: { readonly id: SonnerId; readonly direction: 'left' | 'right' | 'up' | 'down' },
    ) =>
      leave($, (entry) =>
        entry.toast.id === id
          ? { reason: 'dismiss', patch: { swipeOut: true, swipeDirection: direction } }
          : undefined,
      ),
  },
  subscriptions: ({ model, props }: { readonly model: Model; readonly props: Props }) => [
    Subscription.make(
      'sonner-store',
      Stream.callback<typeof SonnerMessage.Type>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() =>
            SonnerStore.sonnerBus.subscribe((event) => {
              Queue.offerUnsafe(
                queue,
                event.kind === 'publish'
                  ? SonnerMessage.Published({ toast: event.toast })
                  : SonnerMessage.Dismissed({ id: event.id }),
              );
            }),
          ),
          (unsubscribe) => Effect.sync(unsubscribe),
        ).pipe(Effect.asVoid),
      ),
    ),
    clockRuns(model, props.options) &&
      Subscription.make('sonner-clock', clock(SonnerGeometry.sonner.tick)),
    ...model.entries
      .filter((entry) => entry.removed)
      .map((entry) =>
        Subscription.make('sonner-leave', entry.toast.id, (id) =>
          Stream.fromEffect(Effect.sleep(SonnerGeometry.sonner.unmountDelay)).pipe(
            Stream.as(SonnerMessage.Removed({ id })),
          ),
        ),
      ),
  ],
};
