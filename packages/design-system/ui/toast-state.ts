import type {
  ToastKind,
  ToasterToast,
  ToastProviderConfig,
  ToastProviderOptions,
} from '@repo/design-system/ui/toast-options';
import * as ToastStore from '@repo/design-system/ui/toast-store';
import type { ToastEvent } from '@repo/design-system/ui/toast-store';
import { Clock, Effect, Queue, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

const directions = Schema.Literals(['up', 'down', 'left', 'right']);
const swipe = Schema.Struct({
  phase: Schema.Literals(['none', 'start', 'move', 'cancel', 'end']),
  x: Schema.Number,
  y: Schema.Number,
});

/** Milliseconds between two ticks of a toast's clock. */
const TICK = 100;
/** Radix's `TOAST_REMOVE_DELAY`: a closed toast leaves the store after this long. */
export const TOAST_REMOVE_DELAY = 1_000_000;
/** The toasts a Toaster keeps at once: its `visibleToasts`, 1 by default as shadcn's `TOAST_LIMIT`. */
const visibleCount = (visible: number | undefined) => Math.max(1, Math.trunc(visible ?? 1));

export const ToastMessage = UiSchema.TaggedEnum({
  Closed: {},
  ExitEnded: {},
  Paused: {},
  Resumed: {},
  Tick: { elapsed: Schema.Number },
  Restart: { duration: Schema.Number },
  SwipeStart: {},
  SwipeMove: { x: Schema.Number, y: Schema.Number },
  SwipeEnd: { x: Schema.Number, y: Schema.Number },
  SwipeCancel: {},
});
export const ToastEvents = UiSchema.TaggedEnum({
  OpenChange: { open: Schema.Boolean },
  Exited: {},
});

export const toastSpec = {
  name: 'DesignSystemToast',
  props: Schema.Struct({
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.optional(Schema.Boolean),
    duration: Schema.Number,
    type: Schema.Literals(['foreground', 'background']),
    label: Schema.String,
    swipeDirection: directions,
    swipeThreshold: Schema.Number,
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    /** The viewport is hovered or focused, so the clock waits. */
    paused: Schema.Boolean,
    /** Milliseconds before the toast closes by itself. */
    remaining: Schema.Number,
    swipe,
  }),
  message: ToastMessage,
  events: ToastEvents,
} as const;
type ToastProps = typeof toastSpec.props.Type;
type ToastModel = typeof toastSpec.model.Type;
type ToastUpdate = Component.Update<
  ToastModel,
  typeof ToastMessage.Type,
  typeof ToastEvents.Type,
  ToastProps
>;

/** Radix's `ToastProvider`: the options the viewport and the toasts share. */
export const toastProvider = (options: ToastProviderOptions = {}): ToastProviderConfig => ({
  label: options.label ?? 'Notification',
  duration: options.duration ?? 5000,
  swipeDirection: options.swipeDirection ?? 'right',
  swipeThreshold: options.swipeThreshold ?? 50,
});

/** A handler that only runs a callback sends no message. */
export function nothing(effect: (() => void) | undefined): undefined {
  effect?.();
}

export const toastOpen = (props: ToastProps, model: ToastModel) => props.open ?? model.open;
/** A zero or infinite duration never closes the toast. */
const timed = (duration: number) => duration > 0 && Number.isFinite(duration);

/** The ticks of a clock, as the milliseconds since the one before, from the Effect clock. */
function ticks() {
  return Stream.unwrap(
    Clock.currentTimeMillis.pipe(
      Effect.map((start) => {
        let last = start;
        return Stream.tick(`${TICK} millis`).pipe(
          Stream.mapEffect(() => Clock.currentTimeMillis),
          Stream.map((now) => {
            const elapsed = now - last;
            last = now;
            return ToastMessage.Tick({ elapsed });
          }),
        );
      }),
    ),
  );
}

/** Radix's `handleClose`: controlled, the toast only reports; uncontrolled, it also closes. */
function close($: ToastUpdate, patch: Partial<ToastModel> = {}) {
  if (!toastOpen($.props, $.model)) {
    return $.evolve(patch);
  }
  const closed = $.props.open === undefined ? { ...patch, open: false } : patch;
  return $.evolve(closed).emit(ToastEvents.OpenChange({ open: false }));
}

export const toastState = {
  init: ($: { readonly props: ToastProps }): ToastModel => ({
    open: $.props.defaultOpen ?? true,
    paused: false,
    remaining: $.props.duration,
    swipe: { phase: 'none', x: 0, y: 0 },
  }),
  update: {
    Closed: ($: ToastUpdate) => close($),
    ExitEnded: ($: ToastUpdate) => $.emit(ToastEvents.Exited()),
    Paused: ($: ToastUpdate) => $.evolve({ paused: true }),
    Resumed: ($: ToastUpdate) => $.evolve({ paused: false }),
    Restart: ($: ToastUpdate, { duration }: { readonly duration: number }) =>
      $.evolve({ remaining: duration }),
    Tick: ($: ToastUpdate, { elapsed }: { readonly elapsed: number }) => {
      const remaining = $.model.remaining - elapsed;
      const running = toastOpen($.props, $.model) && !$.model.paused;
      if (!running) {
        return $.model;
      }
      return remaining > 0 ? $.evolve({ remaining }) : close($, { remaining });
    },
    SwipeStart: ($: ToastUpdate) => $.evolve({ swipe: { phase: 'start', x: 0, y: 0 } }),
    SwipeMove: ($: ToastUpdate, { x, y }: { readonly x: number; readonly y: number }) =>
      $.evolve({ swipe: { phase: 'move', x, y } }),
    SwipeEnd: ($: ToastUpdate, { x, y }: { readonly x: number; readonly y: number }) =>
      close($, { swipe: { phase: 'end', x, y } }),
    SwipeCancel: ($: ToastUpdate) => $.evolve({ swipe: { phase: 'cancel', x: 0, y: 0 } }),
  },
  subscriptions: ({ model, props }: { readonly model: ToastModel; readonly props: ToastProps }) => {
    const open = toastOpen(props, model);
    return [
      // A new duration, or the toast opening again, starts the clock over.
      Subscription.make('toast-duration', [props.duration, open], ([duration]) =>
        Stream.make(ToastMessage.Restart({ duration: Number(duration) })),
      ),
      open && !model.paused && timed(props.duration) && Subscription.make('toast-clock', ticks()),
    ];
  },
};

/** How a toast is announced to a screen reader. */
export const announcement = (type: ToastKind) => (type === 'foreground' ? 'assertive' : 'polite');

// -----------------------------------------------------------------------------
// The Toaster: the toasts of the store, and the closed ones that have left.
// -----------------------------------------------------------------------------

const toastSchema = Schema.declare(
  (value): value is ToasterToast => typeof value === 'object' && value !== null && 'id' in value,
);
const partialSchema = Schema.declare(
  (value): value is Partial<ToasterToast> & { readonly id: string } =>
    typeof value === 'object' && value !== null && 'id' in value,
);

export const ToasterMessage = UiSchema.TaggedEnum({
  Added: { toast: toastSchema },
  Updated: { toast: partialSchema },
  Dismissed: { id: Schema.UndefinedOr(Schema.String) },
  Removed: { id: Schema.String },
  /** A closed toast finished its exit animation. */
  Exited: { id: Schema.String },
  /** The pointer or focus came onto the stack, or left it. */
  Expanded: { expanded: Schema.Boolean },
});
export const toasterSpec = {
  name: 'DesignSystemToaster',
  props: Schema.Struct({
    position: Schema.optional(
      Schema.Literals([
        'top-left',
        'top-center',
        'top-right',
        'bottom-left',
        'bottom-center',
        'bottom-right',
      ]),
    ),
    visibleToasts: Schema.optional(Schema.Number),
    expand: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    toasts: Schema.Array(toastSchema),
    /** The toasts that closed and finished their exit animation. */
    exited: Schema.Array(Schema.String),
    /** A stacked Toaster spreads its toasts out while the pointer or focus is on them. */
    expanded: Schema.Boolean,
  }),
  message: ToasterMessage,
} as const;
type ToasterModel = typeof toasterSpec.model.Type;
type ToasterUpdate = Component.Update<
  ToasterModel,
  typeof ToasterMessage.Type,
  never,
  typeof toasterSpec.props.Type
>;

/** A toast the store forgot, or opened again, can leave the list. */
const settle = (
  $: ToasterUpdate,
  toasts: ReadonlyArray<ToasterToast>,
  exited: ReadonlyArray<string> = $.model.exited,
) =>
  $.evolve({
    toasts,
    exited: exited.filter((id) => toasts.some((toast) => toast.id === id && toast.open === false)),
  });

/** What the store's event is, as a message of the Toaster. */
function toasterMessage(event: ToastEvent) {
  if (event.kind === 'add') {
    return ToasterMessage.Added({ toast: event.toast });
  }
  if (event.kind === 'update') {
    return ToasterMessage.Updated({ toast: event.toast });
  }
  return ToasterMessage.Dismissed({ id: event.id });
}

export const toasterState = {
  init: (): ToasterModel => ({ toasts: [], exited: [], expanded: false }),
  update: {
    Added: ($: ToasterUpdate, { toast }: { readonly toast: ToasterToast }) =>
      settle($, [toast, ...$.model.toasts].slice(0, visibleCount($.props.visibleToasts))),
    Updated: (
      $: ToasterUpdate,
      { toast }: { readonly toast: Partial<ToasterToast> & { readonly id: string } },
    ) =>
      settle(
        $,
        $.model.toasts.map((each) => (each.id === toast.id ? { ...each, ...toast } : each)),
      ),
    Dismissed: ($: ToasterUpdate, { id }: { readonly id: string | undefined }) =>
      settle(
        $,
        $.model.toasts.map((each) =>
          id === undefined || each.id === id ? { ...each, open: false } : each,
        ),
      ),
    Removed: ($: ToasterUpdate, { id }: { readonly id: string }) =>
      settle(
        $,
        $.model.toasts.filter((each) => each.id !== id),
      ),
    Exited: ($: ToasterUpdate, { id }: { readonly id: string }) =>
      $.model.exited.includes(id) ? $.model : $.evolve({ exited: [...$.model.exited, id] }),
    Expanded: ($: ToasterUpdate, { expanded }: { readonly expanded: boolean }) =>
      $.model.expanded === expanded ? $.model : $.evolve({ expanded }),
  },
  subscriptions: ({ model }: { readonly model: ToasterModel }) => [
    Subscription.make(
      'toast-store',
      Stream.callback<typeof ToasterMessage.Type>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() =>
            ToastStore.toastBus.subscribe((event) => {
              Queue.offerUnsafe(queue, toasterMessage(event));
            }),
          ),
          (unsubscribe) => Effect.sync(unsubscribe),
        ).pipe(Effect.asVoid),
      ),
    ),
    ...model.toasts
      .filter((toast) => toast.open === false)
      .map((toast) =>
        Subscription.make('toast-remove', toast.id, (id) =>
          Stream.fromEffect(Effect.sleep(TOAST_REMOVE_DELAY)).pipe(
            Stream.as(ToasterMessage.Removed({ id })),
          ),
        ),
      ),
  ],
};

/** The toasts a Toaster shows: open or still leaving, newest first, at most `visible`. */
export function shownToasts(model: ToasterModel, visible?: number) {
  return model.toasts
    .filter((toast) => !model.exited.includes(toast.id))
    .slice(0, visibleCount(visible));
}

/** How a toast of this tone is announced: an error at once, the others politely. */
export const toneKind = (toast: ToasterToast): ToastKind =>
  toast.type ?? (toast.tone === undefined || toast.tone === 'error' ? 'foreground' : 'background');
