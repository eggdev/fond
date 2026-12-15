import * as PopoverState from '@repo/design-system/ui/popover-state';
import { Effect, Schema } from 'effect';
import type { Component } from 'effect/ui';
import { Command, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { PreviewCard } from 'effect/ui/kit';

const message = UiSchema.TaggedEnum({
  SetOpen: { open: Schema.Boolean },
  Focused: { visible: Schema.Boolean },
  Blurred: {},
  Waited: { generation: Schema.Number, opening: Schema.Boolean },
});
const spec = {
  name: 'DesignSystemHoverCard',
  props: Schema.Struct(PopoverState.popperFields),
  model: Schema.Struct({
    open: Schema.Boolean,
    /** Counts focus and blur of the trigger, so the wait of an earlier one is ignored. */
    generation: Schema.Number,
    /** Focus that the kit ignores opened the card, so the blur that follows closes it. */
    focusOpened: Schema.Boolean,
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

/** The wait before a focus opens or closes the card, as the hover delay is for a pointer. */
const wait = Command.make(
  'DesignSystemHoverCardWait',
  { args: { ms: Schema.Number, generation: Schema.Number, opening: Schema.Boolean } },
  ({ ms, generation, opening }) =>
    Effect.sleep(ms).pipe(Effect.as(message.Waited({ generation, opening }))),
);

function change($: Update, open: boolean, focusOpened: boolean) {
  const step =
    $.props.open === undefined ? $.evolve({ open, focusOpened }) : $.evolve({ focusOpened });
  return step.emit(PopoverState.popperEvent.Changed({ open }));
}

/**
 * The hover card's open state over the kit's preview card. The kit opens a
 * card for focus that shows a ring; Radix opens it on any focus of the trigger,
 * a click included, so `focusOpen` adds that after the same delay.
 */
export const HoverCardControl = Html.component(spec).make({
  init: ($) => ({ open: $.props.defaultOpen ?? false, generation: 0, focusOpened: false }),
  update: {
    SetOpen: ($, { open }) => change($, open, false),
    Focused: ($, { visible }) => {
      if (visible) {
        return $.model;
      }
      const generation = $.model.generation + 1;
      return $.evolve({ generation }).run(
        wait.make({ ms: $.props.openDelay ?? 700, generation, opening: true }),
      );
    },
    Blurred: ($) => {
      const generation = $.model.generation + 1;
      const open = $.props.open ?? $.model.open;
      return open && $.model.focusOpened
        ? $.evolve({ generation }).run(
            wait.make({ ms: $.props.closeDelay ?? 300, generation, opening: false }),
          )
        : $.evolve({ generation });
    },
    Waited: ($, { generation, opening }) => {
      const open = $.props.open ?? $.model.open;
      if (generation !== $.model.generation || open === opening) {
        return $.model;
      }
      return change($, opening, opening);
    },
  },
  parts: (p, model) =>
    p.child(PreviewCard, {
      props: {
        open: p.props.open ?? model.open,
        side: p.props.side ?? 'bottom',
        align: p.props.align ?? 'center',
        sideOffset: p.props.sideOffset ?? 4,
        alignOffset: p.props.alignOffset,
        positionMethod: 'fixed',
        collisionPadding: 0,
      },
      onEmit: {
        RequestedOpen: () => message.SetOpen({ open: true }),
        RequestedClose: () => message.SetOpen({ open: false }),
        Settled: () => {
          /* Open state already changed on the request. */
        },
      },
      parts: (kit) => ({
        ...kit,
        focusOpen: p.part('a', (link) =>
          link
            .on('focus', ({ focusVisible }) => message.Focused({ visible: focusVisible }))
            .on('blur', message.Blurred()),
        ),
      }),
    }),
});
