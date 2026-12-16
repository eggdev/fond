import { Duration, Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const ixTooltipGroupMessage = UiSchema.TaggedEnum({
  OpenRequested: {
    id: Schema.String,
    immediate: Schema.Boolean,
    order: Schema.Number,
  },
  OpenTimerFired: {
    id: Schema.String,
    order: Schema.Number,
    seq: Schema.Number,
  },
  CloseRequested: {
    id: Schema.String,
    immediate: Schema.Boolean,
  },
  CloseTimerFired: {
    id: Schema.String,
    seq: Schema.Number,
  },
  CoolTimerFired: {
    seq: Schema.Number,
  },
  Dismissed: {
    id: Schema.String,
  },
  Unblocked: {
    id: Schema.String,
  },
  Reset: {},
});

export const ixTooltipGroupEvent = UiSchema.TaggedEnum({
  WarmChanged: { warm: Schema.Boolean },
});

export const ixTooltipGroupSpec = {
  name: 'IxTooltipGroup',
  props: Schema.Struct({
    openDelay: Schema.Number,
    closeDelay: Schema.Number,
    skipDelay: Schema.Number,
  }),
  model: Schema.Struct({
    activeId: Schema.NullOr(Schema.String),
    pendingId: Schema.NullOr(Schema.String),
    blockedId: Schema.NullOr(Schema.String),
    warm: Schema.Boolean,
    skipped: Schema.Boolean,
    lastOrder: Schema.NullOr(Schema.Number),
    travel: Schema.Number,
    openSeq: Schema.Number,
    closeSeq: Schema.Number,
    coolSeq: Schema.Number,
  }),
  message: ixTooltipGroupMessage,
  events: ixTooltipGroupEvent,
} as const;

type Update = Component.Update<
  typeof ixTooltipGroupSpec.model.Type,
  typeof ixTooltipGroupMessage.Type,
  typeof ixTooltipGroupEvent.Type,
  typeof ixTooltipGroupSpec.props.Type
>;

const scheduleOpen = Command.make(
  'IxTooltipOpenDelay',
  { args: { id: Schema.String, order: Schema.Number, seq: Schema.Number, delay: Schema.Number } },
  ({ id, order, seq, delay }) =>
    Effect.sleep(Duration.millis(delay)).pipe(
      Effect.as(ixTooltipGroupMessage.OpenTimerFired({ id, order, seq })),
    ),
);

const scheduleClose = Command.make(
  'IxTooltipCloseDelay',
  { args: { id: Schema.String, seq: Schema.Number, delay: Schema.Number } },
  ({ id, seq, delay }) =>
    Effect.sleep(Duration.millis(delay)).pipe(
      Effect.as(ixTooltipGroupMessage.CloseTimerFired({ id, seq })),
    ),
);

const scheduleCool = Command.make(
  'IxTooltipCoolDelay',
  { args: { seq: Schema.Number, delay: Schema.Number } },
  ({ seq, delay }) =>
    Effect.sleep(Duration.millis(delay)).pipe(
      Effect.as(ixTooltipGroupMessage.CoolTimerFired({ seq })),
    ),
);

function activate($: Update, id: string, order: number) {
  const wasWarm = $.model.warm;
  const travel = $.model.lastOrder === null ? 0 : Math.sign(order - $.model.lastOrder);
  const next = $.evolve({
    activeId: id,
    pendingId: null,
    warm: true,
    skipped: wasWarm,
    lastOrder: order,
    travel,
    openSeq: (n) => n + 1,
    closeSeq: (n) => n + 1,
    coolSeq: (n) => n + 1,
  });
  return wasWarm ? next : next.emit(ixTooltipGroupEvent.WarmChanged({ warm: true }));
}

function finishClose($: Update) {
  const { skipDelay } = $.props;
  const coolSeq = $.model.coolSeq + 1;
  const step = $.evolve({
    activeId: null,
    pendingId: null,
    closeSeq: (n) => n + 1,
    coolSeq,
    warm: skipDelay > 0 ? $.model.warm : false,
  });
  if (skipDelay <= 0) {
    return $.model.warm ? step.emit(ixTooltipGroupEvent.WarmChanged({ warm: false })) : step;
  }
  return step.run(scheduleCool.make({ seq: coolSeq, delay: skipDelay }));
}

export const ixTooltipGroupState = {
  init: () => ({
    activeId: null,
    pendingId: null,
    blockedId: null,
    warm: false,
    skipped: false,
    lastOrder: null,
    travel: 0,
    openSeq: 0,
    closeSeq: 0,
    coolSeq: 0,
  }),
  update: {
    OpenRequested: (
      $: Update,
      {
        id,
        immediate,
        order,
      }: { readonly id: string; readonly immediate: boolean; readonly order: number },
    ) => {
      if ($.model.blockedId === id) {
        return $.model;
      }
      if ($.model.activeId === id) {
        return $.evolve({
          pendingId: null,
          openSeq: (n) => n + 1,
          closeSeq: (n) => n + 1,
          coolSeq: (n) => n + 1,
        });
      }
      if (immediate || $.model.warm || $.props.openDelay <= 0) {
        return activate($, id, order);
      }
      const seq = $.model.openSeq + 1;
      return $.evolve({
        pendingId: id,
        openSeq: seq,
        closeSeq: (n) => n + 1,
        coolSeq: (n) => n + 1,
      }).run(scheduleOpen.make({ id, order, seq, delay: $.props.openDelay }));
    },
    OpenTimerFired: (
      $: Update,
      { id, order, seq }: { readonly id: string; readonly order: number; readonly seq: number },
    ) => {
      if (seq !== $.model.openSeq || $.model.pendingId !== id || $.model.blockedId === id) {
        return $.model;
      }
      return activate($, id, order);
    },
    CloseRequested: (
      $: Update,
      { id, immediate }: { readonly id: string; readonly immediate: boolean },
    ) => {
      const cancelPending = $.model.pendingId === id;
      if ($.model.activeId !== id) {
        return cancelPending ? $.evolve({ pendingId: null, openSeq: (n) => n + 1 }) : $.model;
      }
      if (immediate || $.props.closeDelay <= 0) {
        return finishClose($);
      }
      const seq = $.model.closeSeq + 1;
      return $.evolve({
        pendingId: cancelPending ? null : $.model.pendingId,
        openSeq: cancelPending ? $.model.openSeq + 1 : $.model.openSeq,
        closeSeq: seq,
      }).run(scheduleClose.make({ id, seq, delay: $.props.closeDelay }));
    },
    CloseTimerFired: ($: Update, { id, seq }: { readonly id: string; readonly seq: number }) => {
      if (seq !== $.model.closeSeq || $.model.activeId !== id) {
        return $.model;
      }
      return finishClose($);
    },
    CoolTimerFired: ($: Update, { seq }: { readonly seq: number }) => {
      if (seq !== $.model.coolSeq || !$.model.warm || $.model.activeId !== null) {
        return $.model;
      }
      return $.evolve({ warm: false }).emit(ixTooltipGroupEvent.WarmChanged({ warm: false }));
    },
    Dismissed: ($: Update, { id }: { readonly id: string }) => {
      const wasActive = $.model.activeId === id;
      const wasWarm = $.model.warm;
      const step = $.evolve({
        blockedId: id,
        pendingId: null,
        activeId: wasActive ? null : $.model.activeId,
        warm: false,
        openSeq: (n) => n + 1,
        closeSeq: (n) => n + 1,
        coolSeq: (n) => n + 1,
      });
      return wasWarm ? step.emit(ixTooltipGroupEvent.WarmChanged({ warm: false })) : step;
    },
    Unblocked: ($: Update, { id }: { readonly id: string }) =>
      $.model.blockedId === id ? $.evolve({ blockedId: null }) : $.model,
    Reset: ($: Update) => {
      const wasWarm = $.model.warm;
      const step = $.evolve({
        activeId: null,
        pendingId: null,
        blockedId: null,
        warm: false,
        skipped: false,
        lastOrder: null,
        travel: 0,
        openSeq: (n) => n + 1,
        closeSeq: (n) => n + 1,
        coolSeq: (n) => n + 1,
      });
      return wasWarm ? step.emit(ixTooltipGroupEvent.WarmChanged({ warm: false })) : step;
    },
  },
};
