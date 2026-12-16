import type {
  ThinkingTraceOptions,
  ThinkingTraceVariant,
  TraceVariant,
} from '@repo/design-system/ui/thinking-trace-options';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

/**
 * State and playback shared by the web and native traces. The trace is a clock of five
 * stages: STAGES[s] ms after stage s comes stage s + 1. Stage 0 holds the header, stage 1
 * opens the panel, stage 2 shows the first two rows, stage 3 shows them all and settles
 * the label, stage 4 closes the panel again. A press on the header overrides the panel.
 */
export const STAGES = [800, 600, 1800, 2600, 1600] as const;
export const LAST_STAGE = STAGES.length - 1;

export const ThinkingTraceMessage = UiSchema.TaggedEnum({
  Staged: {},
  Toggled: {},
  ToolPicked: { primary: Schema.String },
});

export const thinkingTraceSpec = {
  name: 'ThinkingTrace',
  props: Schema.Struct({
    variant: Schema.Literals(['Steps', 'Reasoning', 'Search', 'Coding']),
    autoplay: Schema.Boolean,
    stage: Schema.Number,
    data: Schema.optional(Schema.Any),
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    stage: Schema.Number,
    manualExpanded: Schema.NullOr(Schema.Boolean),
    selectedTool: Schema.NullOr(Schema.String),
  }),
  message: ThinkingTraceMessage,
} as const;

export const VARIANTS: globalThis.Record<ThinkingTraceVariant, TraceVariant> = {
  Steps: {
    active: 'Thinking',
    done: 'Thought for 4 seconds',
    rows: [
      { primary: 'Reading flavor briefs' },
      { primary: 'Scanning supplier lists' },
      { primary: 'Comparing tasting notes', secondary: '6 flavors' },
      { primary: 'Writing the scoop report' },
    ],
  },
  Reasoning: {
    active: 'Thinking',
    done: 'Thought for 4 seconds',
    rows: [
      { primary: 'Summer demand spikes for stone-fruit flavors: peach and apricot lead.' },
      { primary: 'I should check cone inventory before promoting a waffle-bowl special.' },
    ],
  },
  Search: {
    active: 'Searching the web',
    done: 'Searched the web',
    query: 'best waffle cone supplier',
    rows: [
      { primary: 'Joy Cone', secondary: 'joycone.com', href: 'https://joycone.com/' },
      {
        primary: 'WebstaurantStore',
        secondary: 'webstaurantstore.com',
        href: 'https://www.webstaurantstore.com/',
      },
      { primary: 'The Konery', secondary: 'thekonery.com', href: 'https://www.thekonery.com/' },
    ],
  },
  Coding: {
    active: 'Running tools',
    done: 'Ran 3 tools',
    rows: [
      { primary: 'Read', secondary: 'flavors.ts', mono: true },
      { primary: 'Edit', secondary: 'ChurnSchedule.tsx', mono: true, add: 74, del: 41 },
      { primary: 'Run', secondary: 'npm run freeze', mono: true },
    ],
  },
};

export function isAutoExpanded(stage: number) {
  return stage >= 1 && stage < 4;
}

const definition = Component.define(thinkingTraceSpec);
const state = {
  init: definition.init(($) => ({
    stage: Math.max(0, Math.min(LAST_STAGE, $.props.stage)),
    manualExpanded: null,
    selectedTool: null,
  })),
  update: definition.update({
    Staged: ($) => $.evolve({ stage: Math.min(LAST_STAGE, $.model.stage + 1) }),
    Toggled: ($) =>
      $.evolve({ manualExpanded: !($.model.manualExpanded ?? isAutoExpanded($.model.stage)) }),
    ToolPicked: ($, { primary }) =>
      $.evolve({ selectedTool: $.model.selectedTool === primary ? null : primary }),
  }),
  subscriptions: definition.subscriptions(({ model, props }) => [
    props.autoplay &&
      model.stage < LAST_STAGE &&
      Subscription.make('thinking-trace-stage', model.stage, (stage) =>
        Stream.fromEffect(
          Effect.sleep(`${STAGES[stage] ?? 0} millis`).pipe(
            Effect.as(ThinkingTraceMessage.Staged()),
          ),
        ),
      ),
  ]),
};
type TraceUpdate = Component.Update<
  typeof thinkingTraceSpec.model.Type,
  typeof ThinkingTraceMessage.Type,
  never,
  typeof thinkingTraceSpec.props.Type
>;
export const thinkingTraceState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: TraceUpdate, message: typeof ThinkingTraceMessage.Type) => state.update($, message),
};

export function thinkingTraceProps(options: ThinkingTraceOptions) {
  return {
    variant: options.variant ?? 'Steps',
    autoplay: options.autoplay ?? true,
    stage: options.stage ?? 0,
    ...(options.data === undefined ? {} : { data: options.data }),
    ...(options.className === undefined ? {} : { className: options.className }),
  };
}

type Model = typeof thinkingTraceSpec.model.Type;
type Props = typeof thinkingTraceSpec.props.Type;

/** Rows shown at a stage: none, then the first two, then all. */
function visibleCount(stage: number, total: number) {
  if (stage < 2) {
    return 0;
  }
  return stage === 2 ? Math.min(2, total) : total;
}

/** What a view draws from its model and props. */
export function traceView(model: Model, props: Props) {
  const data: TraceVariant = props.data ?? VARIANTS[props.variant];
  const { stage } = model;
  const expanded = model.manualExpanded ?? isAutoExpanded(stage);
  const working = stage < 3;
  const count = visibleCount(stage, data.rows.length);
  return {
    data,
    stage,
    expanded,
    working,
    label: working ? data.active : data.done,
    rows: data.rows.slice(0, count),
    selectedTool: model.selectedTool,
    more: props.variant === 'Search' && stage >= 3,
  };
}

/** A diff count, `+74` or `-41`. */
export function diffText(sign: '+' | '-', count: number | undefined) {
  return `${sign}${count ?? ''}`;
}
