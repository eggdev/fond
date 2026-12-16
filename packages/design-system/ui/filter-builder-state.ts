import * as UiFilterBuilderOptions from '@repo/design-system/ui/filter-builder-options';
import type {
  FilterBuilderOptions,
  FilterPicker as PickerOf,
  FilterPickItem as PickItemOf,
  FilterTone,
} from '@repo/design-system/ui/filter-builder-options';
import { fillLabel } from '@repo/design-system/ui/labels';
import { Component } from 'effect/ui';

type Model = typeof UiFilterBuilderOptions.filterBuilderSpec.model.Type;
type Props = typeof UiFilterBuilderOptions.filterBuilderSpec.props.Type;
type Msg = typeof UiFilterBuilderOptions.filterBuilderMessage.Type;
type Update = Component.Update<
  Model,
  Msg,
  typeof UiFilterBuilderOptions.filterBuilderEvents.Type,
  Props
>;
export type FilterFieldProps = Props['fields'][number];
export type FilterRuleModel = Model['rules'][number];

const commit = ($: Update, rules: ReadonlyArray<FilterRuleModel>, extra: Partial<Model>) =>
  $.evolve({
    rules,
    ...extra,
    status: fillLabel(rules.length === 1 ? $.props.labels.countOne : $.props.labels.count, {
      count: rules.length,
    }),
  }).emit(
    UiFilterBuilderOptions.filterBuilderEvents.Changed({
      rules: rules.map((r) => ({ field: r.field, operator: r.operator, values: [...r.values] })),
    }),
  );

const closed = { openKind: '', openUid: 0, query: '' } as const;

const updatePicker = ($: Update, message: Msg) => {
  if (message._tag === 'Toggled') {
    const same = $.model.openKind === message.kind && $.model.openUid === message.uid;
    return $.evolve(same ? closed : { openKind: message.kind, openUid: message.uid, query: '' });
  }
  if (message._tag === 'Dismissed') {
    return $.evolve(closed);
  }
  if (message._tag === 'Searched') {
    return $.evolve({ query: message.value });
  }
  return null;
};

/** The values a rule keeps when its operator changes. */
const keptValues = (operator: string, values: ReadonlyArray<string>) => {
  if (!UiFilterBuilderOptions.filterNeedsValue(operator)) {
    return [];
  }
  return UiFilterBuilderOptions.filterIsMulti(operator) ? values : values.slice(0, 1);
};

const updateValues = ($: Update, message: Msg) => {
  const { rules } = $.model;
  const edit = (change: (rule: FilterRuleModel) => FilterRuleModel) =>
    rules.map((r) => ('uid' in message && r.uid === message.uid ? change(r) : r));
  if (message._tag === 'SetOperator') {
    const { operator } = message;
    return commit(
      $,
      edit((r) => ({ ...r, operator, values: keptValues(operator, r.values) })),
      closed,
    );
  }
  if (message._tag === 'PickedValue') {
    const rule = rules.find((r) => r.uid === message.uid);
    if (rule === undefined) {
      return $.model;
    }
    const multi = UiFilterBuilderOptions.filterIsMulti(rule.operator);
    const toggled = rule.values.includes(message.value)
      ? rule.values.filter((v) => v !== message.value)
      : [...rule.values, message.value];
    const values = multi ? toggled : [message.value];
    return commit(
      $,
      edit((r) => ({ ...r, values })),
      multi ? {} : closed,
    );
  }
  if (message._tag === 'TypedValue') {
    const values = message.text === '' ? [] : [message.text];
    return commit(
      $,
      edit((r) => ({ ...r, values })),
      {},
    );
  }
  if (message._tag === 'Negated') {
    return commit(
      $,
      edit((r) => ({
        ...r,
        operator: UiFilterBuilderOptions.filterNegations[r.operator] ?? r.operator,
      })),
      closed,
    );
  }
  return null;
};

const updateRules = ($: Update, message: Msg) => {
  const { rules } = $.model;
  if (message._tag === 'Added') {
    const field = $.props.fields.find((f) => f.id === message.field);
    if (field === undefined) {
      return $.model;
    }
    const fallback = field.type === 'text' ? 'contains' : 'any_of';
    const values: string[] = [];
    const rule = {
      uid: $.model.nextUid,
      field: field.id,
      operator: field.defaultOperator === '' ? fallback : field.defaultOperator,
      values,
    };
    return commit($, [...rules, rule], { ...closed, nextUid: $.model.nextUid + 1 });
  }
  if (message._tag === 'Removed') {
    return commit(
      $,
      rules.filter((r) => r.uid !== message.uid),
      closed,
    );
  }
  if (message._tag === 'Duplicated') {
    const at = rules.findIndex((r) => r.uid === message.uid);
    const source = rules[at];
    if (source === undefined) {
      return $.model;
    }
    const copy = { ...source, uid: $.model.nextUid, values: [...source.values] };
    return commit($, [...rules.slice(0, at + 1), copy, ...rules.slice(at + 1)], {
      ...closed,
      nextUid: $.model.nextUid + 1,
    });
  }
  return commit($, [], closed);
};

export const filterBuilderState = {
  init: Component.define(UiFilterBuilderOptions.filterBuilderSpec).init(($): Model => ({
    rules: $.props.defaultRules.map((r, i) => ({
      uid: i + 1,
      field: r.field,
      operator: r.operator,
      values: [...r.values],
    })),
    nextUid: $.props.defaultRules.length + 1,
    ...closed,
    status: '',
  })),
  update: ($: Update, message: Msg) =>
    updatePicker($, message) ?? updateValues($, message) ?? updateRules($, message),
};

const asTone = (tone: string): FilterTone | undefined =>
  tone === 'neutral' ||
  tone === 'info' ||
  tone === 'success' ||
  tone === 'warning' ||
  tone === 'danger'
    ? tone
    : undefined;

const chipSummary = (
  type: string,
  needs: boolean,
  labels: ReadonlyArray<string>,
  words: Props['labels'],
) => {
  if (!needs) {
    return '';
  }
  if (labels.length === 0) {
    return type === 'text' ? words.enterText : words.selectValue;
  }
  return labels.length === 1
    ? (labels[0] ?? '')
    : fillLabel(words.selected, { count: labels.length });
};

/** The chip's summary line and its accessible name. */
export function filterChip(field: FilterFieldProps, rule: FilterRuleModel, words: Props['labels']) {
  const labels = rule.values.map((v) => field.options.find((o) => o.value === v)?.label ?? v);
  const count = labels.length;
  const needs = UiFilterBuilderOptions.filterNeedsValue(rule.operator);
  const summary = chipSummary(field.type, needs, labels, words);
  const op = UiFilterBuilderOptions.filterOperatorLabel(field, rule.operator);
  const aria = `${field.label} ${op}${needs && count > 0 ? ` ${summary}` : ''}`;
  const only = count === 1 ? field.options.find((o) => o.value === rule.values[0]) : undefined;
  return {
    needsValue: needs,
    empty: count === 0,
    summary,
    aria,
    opLabel: op,
    tone: only === undefined ? undefined : asTone(only.tone),
  };
}

/** What the open picker lists, with the search text already applied. */
export type FilterPicker = PickerOf<Msg>;
export type FilterPickItem = PickItemOf<Msg>;

export function filterPicker(props: Props, model: Model): FilterPicker | undefined {
  const { openKind: kind, openUid: uid } = model;
  const rule = model.rules.find((r) => r.uid === uid);
  const field = rule === undefined ? undefined : props.fields.find((f) => f.id === rule.field);
  const q = model.query.trim().toLowerCase();
  const narrow = (items: ReadonlyArray<FilterPickItem>) =>
    q === '' ? items : items.filter((i) => i.label.toLowerCase().includes(q));
  if (kind === 'add') {
    const items = props.fields.map((f) => ({
      key: f.id,
      label: f.label,
      icon: UiFilterBuilderOptions.filterIconKey(f),
      checked: false,
      message: UiFilterBuilderOptions.filterBuilderMessage.Added({ field: f.id }),
    }));
    return {
      kind: 'list',
      label: props.labels.addMenu,
      search: { placeholder: props.labels.searchFields, empty: props.labels.noFields },
      items: narrow(items),
    };
  }
  if (rule === undefined || field === undefined) {
    return undefined;
  }
  if (kind === 'op') {
    return {
      kind: 'list',
      label: fillLabel(props.labels.fieldOperator, { field: field.label }),
      items: UiFilterBuilderOptions.filterOperators(field).map((op) => ({
        key: op,
        label: UiFilterBuilderOptions.filterOperatorLabel(field, op),
        checked: rule.operator === op,
        message: UiFilterBuilderOptions.filterBuilderMessage.SetOperator({ uid, operator: op }),
      })),
    };
  }
  if (kind === 'menu') {
    return {
      kind: 'list',
      label: fillLabel(props.labels.fieldOptions, { field: field.label }),
      items: [
        {
          key: 'duplicate',
          label: props.labels.duplicate,
          icon: 'copy',
          checked: false,
          message: UiFilterBuilderOptions.filterBuilderMessage.Duplicated({ uid }),
        },
        ...(UiFilterBuilderOptions.filterNegations[rule.operator] === undefined
          ? []
          : [
              {
                key: 'negate',
                label: props.labels.negate,
                icon: 'ban',
                checked: false,
                message: UiFilterBuilderOptions.filterBuilderMessage.Negated({ uid }),
              },
            ]),
        {
          key: 'remove',
          label: props.labels.remove,
          icon: 'trash',
          checked: false,
          danger: true,
          message: UiFilterBuilderOptions.filterBuilderMessage.Removed({ uid }),
        },
      ],
    };
  }
  if (kind !== 'val') {
    return undefined;
  }
  if (field.type === 'text') {
    return {
      kind: 'text',
      label: `${field.label} ${UiFilterBuilderOptions.filterOperatorLabel(field, rule.operator)}`,
      typeValue: props.labels.typeValue,
      value: rule.values[0] ?? '',
      uid,
    };
  }
  return {
    kind: 'list',
    label: field.label,
    search:
      field.options.length > 6
        ? { placeholder: props.labels.searchValues, empty: props.labels.noValues }
        : undefined,
    items: (field.options.length > 6 ? narrow : (items: ReadonlyArray<FilterPickItem>) => items)(
      field.options.map((o) => ({
        key: o.value,
        label: o.label,
        tone: asTone(o.tone),
        checked: rule.values.includes(o.value),
        message: UiFilterBuilderOptions.filterBuilderMessage.PickedValue({ uid, value: o.value }),
      })),
    ),
  };
}

const definedLabels = (labels: Partial<globalThis.Record<string, string>> | undefined) => {
  const out: globalThis.Record<string, string> = {};
  for (const [operator, label] of Object.entries(labels ?? {})) {
    if (label !== undefined) {
      out[operator] = label;
    }
  }
  return out;
};

/** What the options hand the component as props. */
export const filterBuilderProps = <M>(options: FilterBuilderOptions<M>): Props => ({
  fields: options.fields.map((f) => ({
    id: f.id,
    label: f.label,
    icon: f.icon ?? '',
    type: f.type,
    options: (f.options ?? []).map((o) => ({ value: o.value, label: o.label, tone: o.tone ?? '' })),
    operatorLabels: definedLabels(f.operatorLabels),
    defaultOperator: f.defaultOperator ?? '',
  })),
  defaultRules: (options.defaultRules ?? []).map((r) => ({
    field: r.field,
    operator: r.operator,
    values: [...r.values],
  })),
  label: options.label ?? 'Filters',
  clearLabel: options.clearLabel ?? 'Clear',
  labels: { ...UiFilterBuilderOptions.filterBuilderLabels, ...options.labels },
  className: options.className ?? '',
});

/** The options' callbacks, bound to the component's events. */
export const filterBuilderEmit = <M>(options: FilterBuilderOptions<M>) => ({
  Changed: ({
    rules,
  }: {
    rules: ReadonlyArray<{
      field: string;
      operator: string;
      values: ReadonlyArray<string>;
    }>;
  }) =>
    options.onChange?.(
      rules.map((r) => ({
        field: r.field,
        operator: UiFilterBuilderOptions.isFilterOperator(r.operator) ? r.operator : 'is',
        values: r.values,
      })),
    ),
});
