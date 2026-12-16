import type {
  ToolChipKind,
  ToolChipStatus,
  ToolChipsOptions,
  ToolDiff,
  ToolIcon,
  ToolRow,
} from '@repo/design-system/ui/tool-chips-options';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

/** One row arrives per STEP_MS; the diff chips follow once every row is in. */
export const STEP_MS = 700;

export const ToolChipsMessage = UiSchema.TaggedEnum({
  Stepped: {},
  Toggled: {},
  RowToggled: { label: Schema.String },
});

const ToolIconSchema = Schema.Literals(['think', 'write', 'run', 'read']);
const ToolDetailLineSchema = Schema.Struct({
  text: Schema.String,
  tone: Schema.optional(Schema.Literal('add')),
});
const ToolRowSchema = Schema.Struct({
  icon: ToolIconSchema,
  label: Schema.String,
  chip: Schema.String,
  mono: Schema.optional(Schema.Boolean),
  detailMono: Schema.optional(Schema.Boolean),
  detail: Schema.Array(ToolDetailLineSchema),
});
const ToolDiffSchema = Schema.Struct({
  file: Schema.String,
  add: Schema.Number,
  del: Schema.Number,
});

export const toolChipsSpec = {
  name: 'ToolChips',
  props: Schema.Struct({
    summary: Schema.String,
    rows: Schema.Array(ToolRowSchema),
    diffs: Schema.Array(ToolDiffSchema),
    autoplay: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    step: Schema.Number,
    open: Schema.Boolean,
    openRows: Schema.Array(Schema.String),
  }),
  message: ToolChipsMessage,
} as const;

type Props = typeof toolChipsSpec.props.Type;
type Model = typeof toolChipsSpec.model.Type;

export const DEFAULT_ROWS: ReadonlyArray<ToolRow> = [
  {
    icon: 'think',
    label: 'Thinking',
    chip: 'Planning the churn schedule',
    detail: [
      { text: 'Weekend demand carries pistachio, so it churns first.' },
      { text: 'Batch capacity leaves two evening freezer windows.' },
    ],
  },
  {
    icon: 'write',
    label: 'Write 204 lines',
    chip: 'ChurnSchedule.tsx',
    mono: true,
    detailMono: true,
    detail: [
      { text: '+ const windows = slots.filter((s) => s.temp <= -12)', tone: 'add' },
      { text: '+ return schedule(windows, { hero: "pistachio" })', tone: 'add' },
    ],
  },
  {
    icon: 'run',
    label: 'Rebuild and verify',
    chip: 'npm run freeze',
    mono: true,
    detailMono: true,
    detail: [{ text: '✓ built in 1.2s' }, { text: '✓ 34 checks passed' }],
  },
  {
    icon: 'read',
    label: 'Read image',
    chip: 'flavor-chart.png',
    mono: true,
    detail: [
      { text: '1280 x 720, line chart, three summers.' },
      { text: 'Mint chip trends up 12% through July.' },
    ],
  },
];

export const DEFAULT_DIFFS: ReadonlyArray<ToolDiff> = [
  { file: 'flavors.css', add: 13, del: 0 },
  { file: 'ChurnSchedule.tsx', add: 74, del: 41 },
  { file: 'menu.ts', add: 8, del: 2 },
];

export function toolChipsProps(options: ToolChipsOptions): Props {
  return {
    summary: options.summary ?? '4 tool calls, 2 messages',
    rows: options.rows ?? DEFAULT_ROWS,
    diffs: options.diffs ?? DEFAULT_DIFFS,
    autoplay: options.autoplay ?? true,
    ...(options.className === undefined ? {} : { className: options.className }),
  };
}

/** Every row plus the diff block. */
export const totalSteps = (props: Props) => props.rows.length + 1;

const definition = Component.define(toolChipsSpec);
const state = {
  init: definition.init(($) => ({
    step: $.props.autoplay ? 0 : totalSteps($.props),
    open: true,
    openRows: [],
  })),
  update: definition.update({
    Stepped: ($) => $.evolve({ step: $.model.step + 1 }),
    Toggled: ($) => $.evolve({ open: !$.model.open }),
    RowToggled: ($, { label }) =>
      $.evolve({
        openRows: $.model.openRows.includes(label)
          ? $.model.openRows.filter((entry) => entry !== label)
          : [...$.model.openRows, label],
      }),
  }),
  subscriptions: definition.subscriptions(({ model, props }) => [
    props.autoplay &&
      model.step < totalSteps(props) &&
      Subscription.make('tool-chips-step', model.step, () =>
        Stream.fromEffect(Effect.sleep(`${STEP_MS} millis`)).pipe(
          Stream.as(ToolChipsMessage.Stepped()),
        ),
      ),
  ]),
};
type Update = Component.Update<Model, typeof ToolChipsMessage.Type, never, Props>;
export const toolChipsState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof ToolChipsMessage.Type) => state.update($, message),
};

/** What a view draws from its model and props. */
export function toolChipsView(model: Model, props: Props) {
  return {
    open: model.open,
    rows: props.rows
      .slice(0, model.step)
      .map((row) => ({ row, open: model.openRows.includes(row.label) })),
    diffs: model.step >= totalSteps(props) ? props.diffs : [],
  };
}

const KIND_ICON: globalThis.Record<ToolChipKind, ToolIcon> = {
  call: 'run',
  edit: 'write',
  read: 'read',
};
export const kindIcon = (kind: ToolChipKind | undefined) => KIND_ICON[kind ?? 'call'];

const STATUS_LABEL: globalThis.Record<ToolChipStatus, string> = {
  running: 'running',
  done: 'done',
  failed: 'failed',
};
/** The spoken text of a chip, so status is never conveyed by color alone. */
export function chipLabel(
  label: string,
  status: ToolChipStatus | undefined,
  meta: string | undefined,
) {
  return [label, status === undefined ? undefined : STATUS_LABEL[status], meta]
    .filter((part) => part !== undefined)
    .join(', ');
}

export const diffAdd = (diff: ToolDiff) => `+${diff.add}`;
export const diffDel = (diff: ToolDiff) => (diff.del > 0 ? `-${diff.del}` : undefined);
