import * as PopoverState from '@repo/design-system/ui/popover-state';
import type { Cause } from 'effect';
import { Effect, Queue, Schema, Stream } from 'effect';
import type { Component } from 'effect/ui';
import { Mount, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Tooltip } from 'effect/ui/kit';

const message = UiSchema.TaggedEnum({
  SetOpen: { open: Schema.Boolean },
  ExitStarted: {},
  ExitEnded: {},
});
const spec = {
  name: 'DesignSystemTooltip',
  props: Schema.Struct(PopoverState.popperFields),
  model: Schema.Struct({
    open: Schema.Boolean,
    /** The exit animation is running. */
    exiting: Schema.Boolean,
  }),
  message,
  events: PopoverState.popperEvent,
} as const;
type Update = Component.Update<
  typeof spec.model.Type,
  typeof message.Type,
  typeof PopoverState.popperEvent.Type,
  typeof spec.props.Type
>;

const sender =
  (queue: Queue.Queue<typeof message.Type, Cause.Done>) => (next: typeof message.Type) =>
    Queue.offerUnsafe(queue, next);

/**
 * Reports when the popup's exit animation starts and ends. Radix keeps a
 * tooltip mounted for the exit and ignores a hover that arrives meanwhile.
 */
const trackExit = Mount.makeStream(
  'DesignSystemTooltipExit',
  { args: { open: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof message.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const send = sender(queue);
        let { open } = first;
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (now) =>
            Effect.gen(function* () {
              if (now.open === open) {
                return;
              }
              ({ open } = now);
              if (open) {
                send(message.ExitEnded());
                return;
              }
              send(message.ExitStarted());
              const animations = node.getAnimations();
              if (animations.length > 0) {
                yield* Effect.promise(() =>
                  Promise.all(animations.map((animation) => animation.finished.catch(() => null))),
                );
              }
              send(message.ExitEnded());
            }),
          ),
        );
      }),
    ),
);

function change($: Update, open: boolean) {
  const step = $.props.open === undefined ? $.evolve({ open }) : $;
  return step.emit(PopoverState.popperEvent.Changed({ open }));
}

/**
 * The tooltip's open state over the kit's tooltip: Radix's controllable
 * `open`, and no opening while the last exit still plays.
 */
export const TooltipControl = Html.component(spec).make({
  init: ($) => ({ open: $.props.defaultOpen ?? false, exiting: false }),
  update: {
    SetOpen: ($, { open }) => (open && $.model.exiting ? $.model : change($, open)),
    ExitStarted: ($) => $.evolve({ exiting: true }),
    ExitEnded: ($) => $.evolve({ exiting: false }),
  },
  parts: (p, model) =>
    p.child(Tooltip, {
      props: {
        open: p.props.open ?? model.open,
        delay: p.props.openDelay ?? 700,
        closeDelay: 0,
        disableHoverablePopup: p.props.disableHoverableContent,
        side: p.props.side ?? 'top',
        align: p.props.align ?? 'center',
        sideOffset: p.props.sideOffset ?? 4,
        alignOffset: p.props.alignOffset,
        positionMethod: 'fixed',
        collisionPadding: 0,
      },
      onEmit: {
        RequestedOpen: () => message.SetOpen({ open: true }),
        RequestedClose: () => message.SetOpen({ open: false }),
      },
      parts: (kit) => ({
        ...kit,
        contentId: p.id('content'),
        trackExit: p.part('div', (popup, open: boolean) => popup.onMount(trackExit({ open }))),
      }),
    }),
});
