import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockLineReplayData from '@repo/design-system/ui/block-line-replay-data';
import { lineReplayLabels } from '@repo/design-system/ui/block-line-replay-options';
import type { BlockLineReplayOptions } from '@repo/design-system/ui/block-line-replay-options';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockLineReplayMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Tick: {},
  Seeked: { to: Schema.Number },
  Sped: { speed: Schema.String },
  Jumped: { index: Schema.Number },
  Retried: {},
});

const BlockLineReplayEvents = UiSchema.TaggedEnum({ RetryAsked: {} });

const Message = BlockLineReplayMessage;

export const blockLineReplaySpec = {
  name: 'DesignSystemBlockLineReplay',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    chartLabel: Schema.String,
    start: Schema.String,
    stepMinutes: Schema.Number,
    today: Schema.Array(Schema.Number),
    typical: Schema.Array(Schema.Number),
    moments: Schema.Array(
      Schema.Struct({ at: Schema.Number, title: Schema.String, text: Schema.String }),
    ),
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    step: Schema.Number,
    playing: Schema.Boolean,
    speed: Schema.String,
  }),
  message: Message,
  events: BlockLineReplayEvents,
} as const;

type Props = typeof blockLineReplaySpec.props.Type;
export type BlockLineReplayModel = typeof blockLineReplaySpec.model.Type;
type Update = Component.Update<
  BlockLineReplayModel,
  typeof Message.Type,
  typeof BlockLineReplayEvents.Type,
  Props
>;

const definition = Component.define(blockLineReplaySpec);
const lastOf = (props: Props) => Math.max(0, props.today.length - 1);

export const blockLineReplayState = {
  init: () => ({ step: 0, playing: false, speed: '1' }),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      Toggled: () =>
        $.model.playing
          ? $.evolve({ playing: false })
          : $.evolve({ playing: true, step: $.model.step >= lastOf($.props) ? 0 : $.model.step }),
      Tick: () => {
        if (!$.model.playing) {
          return $.model;
        }
        const last = lastOf($.props);
        const step = Math.min(last, $.model.step + 1);
        const moment = $.props.moments.some((m) => m.at === step);
        return $.evolve({ step, playing: step < last && !moment });
      },
      Seeked: ({ to }) =>
        $.evolve({
          step: Math.min(lastOf($.props), Math.max(0, Math.round(to))),
          playing: false,
        }),
      Sped: ({ speed }) => $.evolve({ speed }),
      Jumped: ({ index }) => {
        const target = $.props.moments[index];
        return target === undefined ? $.model : $.evolve({ step: target.at, playing: false });
      },
      Retried: () => $.emit(BlockLineReplayEvents.RetryAsked()),
    }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.playing &&
      Subscription.make('block-line-replay-clock', `tick-${model.speed}`, () =>
        Stream.tick(
          `${Math.max(20, Math.round(100 / Math.max(1, Number(model.speed))))} millis`,
        ).pipe(Stream.as(Message.Tick())),
      ),
  ]),
};

/** What `BlockLineReplay(h, options)` hands the component as props. */
export const blockLineReplayProps = <M>(options: BlockLineReplayOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  chartLabel: options.chartLabel,
  start: options.start,
  stepMinutes: options.stepMinutes,
  today: options.today,
  typical: options.typical,
  moments: options.moments,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockLineReplayEmit = <M>(options: BlockLineReplayOptions<M>) => ({
  RetryAsked: () => options.onRetry?.(),
});

/** `2026-10-29T00:00` as a local date and time. */
const timeOf = (iso: string) => {
  const [day = '', clock = '00:00'] = iso.split('T');
  const [y = 1970, mo = 1, d = 1] = day.split('-').map(Number);
  const [hh = 0, mm = 0] = clock.split(':').map(Number);
  return new Date(y, mo - 1, d, hh, mm);
};

export function blockLineReplayView(props: Props, model: BlockLineReplayModel) {
  const labels = BlockAnalytics.withLabels(lineReplayLabels, props.labels);
  const clock = new Intl.DateTimeFormat(props.locale, { hour: '2-digit', minute: '2-digit' });
  const start = timeOf(props.start).getTime();
  const timeAt = (i: number) => clock.format(new Date(start + i * props.stepMinutes * 60_000));
  const int = BlockAnalytics.count(props.locale);
  const pct = BlockAnalytics.percent(props.locale, 1);
  const signed = (n: number) => `${n < 0 ? '−' : '+'}${pct(Math.abs(n))}`;
  const last = lastOf(props);
  const step = Math.min(last, model.step);
  const { today, typical, moments } = props;
  const yMax = Math.max(1, ...today, ...typical) * 1.03;
  const px = (i: number) => (i / Math.max(1, last)) * 100;
  const py = (v: number) => 100 - (v / yMax) * 100;
  const now = today[step] ?? 0;
  const base = typical[step] ?? 0;
  const against = base === 0 ? 0 : ((now - base) / base) * 100;
  let peak = 0;
  for (let i = 1; i <= step; i++) {
    if ((today[i] ?? 0) > (today[peak] ?? 0)) {
      peak = i;
    }
  }
  const current = moments.findIndex((m) => m.at === step);
  const currentMoment = current === -1 ? undefined : moments[current];
  const words = { time: timeAt(step), now: int(now), base: int(base) };
  let status = BlockAnalytics.fill(labels.status, words);
  if (model.playing) {
    status = labels.playing;
  } else if (currentMoment !== undefined) {
    status = BlockAnalytics.fill(labels.stoppedAt, { ...words, moment: currentMoment.title });
  }
  const slice = today.slice(0, step + 1).map((v, i) => [px(i), py(v)] as const);
  return {
    labels,
    step,
    last,
    now,
    base,
    against,
    peak,
    peakVal: today[peak] ?? 0,
    reached: moments.map((m) => m.at <= step),
    current,
    status,
    timeAt,
    int,
    signed,
    px,
    py,
    line: BlockLineReplayData.smoothSpline(slice),
    typicalPath: BlockLineReplayData.smoothSpline(typical.map((v, i) => [px(i), py(v)] as const)),
    isEmpty: today.length === 0,
  };
}
