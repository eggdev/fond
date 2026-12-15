import * as BlockGoalTrackerData from '@repo/design-system/ui/block-goal-tracker-data';
import type {
  GoalKeyResult,
  GoalObjective,
  GoalQuarter,
  GoalStatus,
} from '@repo/design-system/ui/block-goal-tracker-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const Draft = Schema.Struct({
  id: Schema.String,
  value: Schema.String,
  status: Schema.String,
  note: Schema.String,
});

export const BlockGoalTrackerModel = Schema.Struct({
  quarter: Schema.Number,
  open: Schema.Array(Schema.String),
  values: Schema.Array(Schema.Struct({ id: Schema.String, value: Schema.Number })),
  statuses: Schema.Array(Schema.Struct({ id: Schema.String, status: Schema.String })),
  notes: Schema.Array(Schema.Struct({ id: Schema.String, note: Schema.String })),
  draft: Schema.NullOr(Draft),
});
export type BlockGoalTrackerModel = typeof BlockGoalTrackerModel.Type;

export const BlockGoalTrackerMessage = UiSchema.TaggedEnum({
  Stepped: { delta: Schema.Number },
  ToggledObjective: { id: Schema.String },
  OpenedCheckIn: { id: Schema.String },
  OpenedNextCheckIn: {},
  EditedValue: { value: Schema.String },
  PickedStatus: { status: Schema.String },
  EditedNote: { value: Schema.String },
  Cancelled: {},
  Saved: {},
});
export type BlockGoalTrackerMessage = typeof BlockGoalTrackerMessage.Type;

export const blockGoalTrackerSpec = {
  name: 'BlockGoalTracker',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockGoalTrackerModel,
  message: BlockGoalTrackerMessage,
} as const;

const definition = Component.define(blockGoalTrackerSpec);

function isGoalStatus(s: string | undefined): s is GoalStatus {
  return s === 'on-track' || s === 'at-risk' || s === 'off-track';
}

const blockGoalTrackerStateRaw = {
  init: definition.init((): BlockGoalTrackerModel => ({
    quarter: 1,
    open: ['noshows'],
    values: BlockGoalTrackerData.ALL_GOAL_KRS.map((k) => ({ id: k.id, value: k.value })),
    statuses: BlockGoalTrackerData.ALL_GOAL_OBJECTIVES.map((o) => ({ id: o.id, status: o.status })),
    notes: [],
    draft: null,
  })),
  update: definition.update({
    Stepped: ($, { delta }) => {
      const quarter = Math.max(
        0,
        Math.min(BlockGoalTrackerData.GOAL_QUARTERS.length - 1, $.model.quarter + delta),
      );
      if (quarter === $.model.quarter) {
        return $.model;
      }
      const firstObj = BlockGoalTrackerData.GOAL_QUARTERS[quarter]?.objectives[0]?.id;
      return $.evolve({
        quarter,
        open: firstObj === undefined ? [] : [firstObj],
        draft: null,
      });
    },
    ToggledObjective: ($, { id }) =>
      $.evolve({
        open: $.model.open.includes(id)
          ? $.model.open.filter((o) => o !== id)
          : [...$.model.open, id],
      }),
    OpenedCheckIn: ($, { id }) => {
      const obj = BlockGoalTrackerData.ALL_GOAL_OBJECTIVES.find((o) =>
        o.krs.some((k) => k.id === id),
      );
      const kr = obj?.krs.find((k) => k.id === id);
      if (obj === undefined || kr === undefined) {
        return $.model;
      }
      return $.evolve({
        open: $.model.open.includes(obj.id) ? $.model.open : [...$.model.open, obj.id],
        draft: {
          id,
          value: BlockGoalTrackerData.fmtGoalValue(
            $.model.values.find((v) => v.id === id)?.value ?? kr.value,
          ),
          status: $.model.statuses.find((s) => s.id === obj.id)?.status ?? obj.status,
          note: '',
        },
      });
    },
    OpenedNextCheckIn: ($) => {
      const q = BlockGoalTrackerData.GOAL_QUARTERS[$.model.quarter];
      if (q === undefined || q.state !== 'current') {
        return $.model;
      }
      const statusOf = (o: GoalObjective) => $.model.statuses.find((s) => s.id === o.id)?.status;
      const obj =
        q.objectives.find((o) => $.model.open.includes(o.id)) ??
        q.objectives.find((o) => statusOf(o) !== 'on-track') ??
        q.objectives[0];
      const kr = obj?.krs[0];
      if (obj === undefined || kr === undefined) {
        return $.model;
      }
      return $.evolve({
        open: $.model.open.includes(obj.id) ? $.model.open : [...$.model.open, obj.id],
        draft: {
          id: kr.id,
          value: BlockGoalTrackerData.fmtGoalValue(
            $.model.values.find((v) => v.id === kr.id)?.value ?? kr.value,
          ),
          status: statusOf(obj) ?? obj.status,
          note: '',
        },
      });
    },
    EditedValue: ($, { value }) =>
      $.model.draft === null ? $.model : $.evolve({ draft: { ...$.model.draft, value } }),
    PickedStatus: ($, { status }) =>
      $.model.draft === null ? $.model : $.evolve({ draft: { ...$.model.draft, status } }),
    EditedNote: ($, { value }) =>
      $.model.draft === null ? $.model : $.evolve({ draft: { ...$.model.draft, note: value } }),
    Cancelled: ($) => $.evolve({ draft: null }),
    Saved: ($) => {
      const d = $.model.draft;
      if (d === null) {
        return $.model;
      }
      const value = BlockGoalTrackerData.parseGoalDraft(d.value);
      if (value === null) {
        return $.model;
      }
      const obj = BlockGoalTrackerData.ALL_GOAL_OBJECTIVES.find((o) =>
        o.krs.some((k) => k.id === d.id),
      );
      if (obj === undefined) {
        return $.model;
      }
      const trimmed = d.note.trim();
      return $.evolve({
        values: $.model.values.map((v) => (v.id === d.id ? { ...v, value } : v)),
        statuses: $.model.statuses.map((s) => (s.id === obj.id ? { ...s, status: d.status } : s)),
        notes:
          trimmed === ''
            ? $.model.notes.filter((n) => n.id !== d.id)
            : [...$.model.notes.filter((n) => n.id !== d.id), { id: d.id, note: trimmed }],
        draft: null,
      });
    },
  }),
};

export function blockGoalTrackerView(model: BlockGoalTrackerModel) {
  const quarter: GoalQuarter = BlockGoalTrackerData.GOAL_QUARTERS[model.quarter] ??
    BlockGoalTrackerData.GOAL_QUARTERS[1] ?? {
      id: 'q4',
      label: 'Q4 2026',
      sub: '',
      note: null,
      state: 'current',
      objectives: [],
    };
  const current = quarter.state === 'current';
  const valueOf = (kr: GoalKeyResult) =>
    model.values.find((v) => v.id === kr.id)?.value ?? kr.value;
  const objPct = (o: GoalObjective) =>
    BlockGoalTrackerData.goalMean(o.krs.map((k) => BlockGoalTrackerData.goalKrPct(k, valueOf(k))));
  const statusOf = (o: GoalObjective): GoalStatus => {
    const raw = model.statuses.find((s) => s.id === o.id)?.status;
    return isGoalStatus(raw) ? raw : o.status;
  };
  const overall = Math.round(BlockGoalTrackerData.goalMean(quarter.objectives.map(objPct)));
  return { quarter, current, valueOf, objPct, statusOf, overall };
}

type BlockGoalTrackerStateUpdate = Component.Update<
  typeof blockGoalTrackerSpec.model.Type,
  typeof blockGoalTrackerSpec.message.Type,
  never,
  typeof blockGoalTrackerSpec.props.Type
>;

export const blockGoalTrackerState = {
  ...blockGoalTrackerStateRaw,
  update: ($: BlockGoalTrackerStateUpdate, message: typeof blockGoalTrackerSpec.message.Type) =>
    blockGoalTrackerStateRaw.update($, message),
};
