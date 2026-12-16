import * as BlockCatchUpData from '@repo/design-system/ui/block-catch-up-data';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockCatchUpMessage = UiSchema.TaggedEnum({
  Range: { index: Schema.Number },
  Started: {},
  Stopped: {},
  Tick: {},
  Read: { id: Schema.String },
  Opened: { id: Schema.String },
  AllRead: {},
});

const Message = BlockCatchUpMessage;

export const blockCatchUpSpec = {
  name: 'DesignSystemBlockCatchUp',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    phase: Schema.Literals(['idle', 'running', 'done', 'stopped']),
    run: Schema.Number,
    tick: Schema.Number,
    range: Schema.Number,
    read: Schema.Array(Schema.String),
    opened: Schema.String,
  }),
  message: Message,
} as const;

const definition = Component.define(blockCatchUpSpec);

const emptyRead: ReadonlyArray<string> = [];

const blockCatchUpStateRaw = {
  init: definition.init(() => ({
    phase: 'idle' as const,
    run: 0,
    tick: 0,
    range: 1,
    read: emptyRead,
    opened: '',
  })),
  update: definition.update({
    Range: ($, { index }) =>
      $.model.phase === 'idle'
        ? $.evolve({ range: index })
        : $.evolve({
            range: index,
            phase: 'running',
            run: $.model.run + 1,
            tick: 0,
            read: [],
            opened: '',
          }),
    Started: ($) =>
      $.model.phase === 'running'
        ? $.model
        : $.evolve({
            phase: 'running',
            run: $.model.run + 1,
            tick: 0,
            read: [],
            opened: '',
          }),
    Stopped: ($) => ($.model.phase === 'running' ? $.evolve({ phase: 'stopped' }) : $.model),
    Tick: ($) => {
      if ($.model.phase !== 'running') {
        return $.model;
      }
      const total = BlockCatchUpData.totalFor($.model.range);
      const next = $.model.tick + 1;
      return $.evolve(next >= total ? { tick: total, phase: 'done' } : { tick: next });
    },
    Read: ($, { id }) =>
      $.evolve({
        read: $.model.read.includes(id)
          ? $.model.read.filter((x) => x !== id)
          : [...$.model.read, id],
        opened: '',
      }),
    Opened: ($, { id }) =>
      $.evolve({
        read: $.model.read.includes(id) ? $.model.read : [...$.model.read, id],
        opened: BlockCatchUpData.UPDATES.find((u) => u.id === id)?.meta ?? '',
      }),
    AllRead: ($) =>
      $.evolve({ read: BlockCatchUpData.forRange($.model.range).map((u) => u.id), opened: '' }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.phase === 'running' &&
      Subscription.make('block-catch-up-stream', `${model.run}-${model.range}`, () =>
        Stream.tick(`${BlockCatchUpData.TICK_MS} millis`).pipe(Stream.as(Message.Tick())),
      ),
  ]),
};

export type BlockCatchUpModel = typeof blockCatchUpSpec.model.Type;

export function blockCatchUpView(model: BlockCatchUpModel) {
  const running = model.phase === 'running';
  const idle = model.phase === 'idle';
  const items = BlockCatchUpData.forRange(model.range);
  const shown = BlockCatchUpData.wordsShown(model.range, model.tick);
  const listed = !idle && model.tick > BlockCatchUpData.LEAD;
  const range = BlockCatchUpData.RANGES[model.range] ?? {
    label: '3 days',
    phrase: '3 days',
    days: 3,
  };
  const readCount = items.filter((u) => model.read.includes(u.id)).length;
  const toolsRead = Math.min(
    BlockCatchUpData.TOOLS.length,
    Math.floor(model.tick / BlockCatchUpData.READ_TICKS),
  );

  const finishedCount = shown.filter(
    (n, i) => n === BlockCatchUpData.tokenize(items[i]?.text ?? '').length,
  ).length;

  let title = `${BlockCatchUpData.plural(items.length, 'update')} while you were away`;
  if (idle) {
    title = 'Welcome back, Priya';
  } else if (running && !listed) {
    title = 'Reading your tools';
  } else if (running) {
    title = `${BlockCatchUpData.plural(finishedCount, 'update')} so far`;
  }

  let footerText = `${readCount} of ${items.length} read`;
  if (idle) {
    footerText = `${BlockCatchUpData.plural(BlockCatchUpData.TOOLS.length, 'tool')} connected`;
  } else if (running) {
    footerText = 'Reading your tools';
  } else if (model.opened !== '') {
    footerText = `Opened ${model.opened}`;
  } else if (model.phase === 'stopped') {
    footerText = `Stopped, ${readCount} of ${items.length} read`;
  }

  return {
    running,
    idle,
    items,
    shown,
    listed,
    range,
    readCount,
    toolsRead,
    title,
    footerText,
  };
}

type BlockCatchUpStateUpdate = Component.Update<
  typeof blockCatchUpSpec.model.Type,
  typeof blockCatchUpSpec.message.Type,
  never,
  typeof blockCatchUpSpec.props.Type
>;

export const blockCatchUpState = {
  ...blockCatchUpStateRaw,
  update: ($: BlockCatchUpStateUpdate, message: typeof blockCatchUpSpec.message.Type) =>
    blockCatchUpStateRaw.update($, message),
};
