import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export type FilterOperator =
  | 'is'
  | 'is_not'
  | 'any_of'
  | 'none_of'
  | 'contains'
  | 'not_contains'
  | 'starts_with'
  | 'ends_with'
  | 'empty'
  | 'not_empty';

/** The color of the dot before an option: a role, never a raw color. */
export type FilterTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export type FilterOption = {
  readonly value: string;
  readonly label: string;
  readonly tone?: FilterTone | undefined;
};

export type FilterField = {
  readonly id: string;
  readonly label: string;
  /** `status`, `priority` or `text` pick a built-in icon. Default by `type`. */
  readonly icon?: 'status' | 'priority' | 'text' | undefined;
  readonly type: 'select' | 'text';
  readonly options?: ReadonlyArray<FilterOption> | undefined;
  /** Override operator wording per field: `{ any_of: 'has any of' }`. */
  readonly operatorLabels?: Partial<globalThis.Record<FilterOperator, string>> | undefined;
  /** The operator a new chip starts with. */
  readonly defaultOperator?: FilterOperator | undefined;
};

export type FilterRule = {
  readonly field: string;
  readonly operator: FilterOperator;
  readonly values: ReadonlyArray<string>;
};

/** The builder's generic words, in English by default. `{field}` and `{count}` are filled in. */
export type FilterBuilderLabels = {
  readonly addFilter: string;
  readonly addMenu: string;
  readonly searchFields: string;
  readonly noFields: string;
  readonly searchValues: string;
  readonly noValues: string;
  readonly typeValue: string;
  readonly enterText: string;
  readonly selectValue: string;
  readonly duplicate: string;
  readonly negate: string;
  readonly remove: string;
  readonly fieldOptions: string;
  readonly fieldOperator: string;
  readonly count: string;
  readonly countOne: string;
  readonly selected: string;
};

export const filterBuilderLabels: FilterBuilderLabels = {
  addFilter: 'Add filter',
  addMenu: 'Add a filter',
  searchFields: 'Search attributes…',
  noFields: 'No attributes found.',
  searchValues: 'Search…',
  noValues: 'No results.',
  typeValue: 'Type a value…',
  enterText: 'Enter text',
  selectValue: 'Select…',
  duplicate: 'Duplicate',
  negate: 'Negate',
  remove: 'Remove',
  fieldOptions: '{field} filter options',
  fieldOperator: '{field} operator',
  count: '{count} filters',
  countOne: '{count} filter',
  selected: '{count} selected',
};

export type FilterBuilderOptions<M> = {
  /** Tells two builders in one view apart; unique across the page. */
  readonly key?: string | undefined;
  readonly fields: ReadonlyArray<FilterField>;
  /** The chips shown first. */
  readonly defaultRules?: ReadonlyArray<FilterRule> | undefined;
  /** The toolbar's accessible name. Default `Filters`. */
  readonly label?: string | undefined;
  readonly clearLabel?: string | undefined;
  readonly labels?: Partial<FilterBuilderLabels> | undefined;
  /** The whole set of rules after every change. */
  readonly onChange?: ((rules: ReadonlyArray<FilterRule>) => M | undefined) | undefined;
  readonly className?: string | undefined;
};

/** The operators each kind of field offers. */
export const filterOperatorsByType: globalThis.Record<
  'select' | 'text',
  ReadonlyArray<FilterOperator>
> = {
  select: ['is', 'is_not', 'any_of', 'none_of', 'empty', 'not_empty'],
  text: [
    'contains',
    'not_contains',
    'is',
    'is_not',
    'starts_with',
    'ends_with',
    'empty',
    'not_empty',
  ],
};

/** How each operator reads. */
export const filterOperatorLabels: Readonly<globalThis.Record<string, string>> = {
  is: 'is',
  is_not: 'is not',
  any_of: 'is any of',
  none_of: 'is none of',
  contains: 'contains',
  not_contains: 'does not contain',
  starts_with: 'starts with',
  ends_with: 'ends with',
  empty: 'is empty',
  not_empty: 'is not empty',
};

export const isFilterOperator = (value: string): value is FilterOperator =>
  Object.hasOwn(filterOperatorLabels, value);

/** The operators a kind of field offers, and how an operator reads on a field. */
type FieldShape = {
  readonly id: string;
  readonly type: string;
  readonly icon: string;
  readonly operatorLabels: Readonly<globalThis.Record<string, string>>;
};

export const filterOperators = (field: Pick<FieldShape, 'type'>) =>
  filterOperatorsByType[field.type === 'text' ? 'text' : 'select'];

export const filterOperatorLabel = (field: Pick<FieldShape, 'operatorLabels'>, operator: string) =>
  field.operatorLabels[operator] ?? filterOperatorLabels[operator] ?? operator;

/** The icon a field shows: its own name, or `text` for a text field, or its id. */
export const filterIconKey = (field: FieldShape) => {
  if (field.icon !== '') {
    return field.icon;
  }
  return field.type === 'text' ? 'text' : field.id;
};

export const filterNeedsValue = (operator: string) =>
  operator !== 'empty' && operator !== 'not_empty';

export const filterIsMulti = (operator: string) => operator === 'any_of' || operator === 'none_of';

/** What Negate turns an operator into. */
export const filterNegations: Partial<globalThis.Record<string, FilterOperator>> = {
  is: 'is_not',
  is_not: 'is',
  any_of: 'none_of',
  none_of: 'any_of',
  contains: 'not_contains',
  not_contains: 'contains',
  empty: 'not_empty',
  not_empty: 'empty',
};

/** One row of a picker: a dot or icon, the label, and a check when chosen. */
export type FilterPickItem<Message> = {
  readonly key: string;
  readonly label: string;
  readonly tone?: FilterTone | undefined;
  /** A field icon name, or `copy`, `ban` or `trash` for the chip menu. */
  readonly icon?: string | undefined;
  readonly checked: boolean;
  readonly danger?: boolean | undefined;
  readonly message: Message;
};

export type FilterPicker<Message> =
  | {
      readonly kind: 'list';
      readonly label: string;
      readonly search?: { readonly placeholder: string; readonly empty: string } | undefined;
      readonly items: ReadonlyArray<FilterPickItem<Message>>;
    }
  | {
      readonly kind: 'text';
      readonly label: string;
      readonly value: string;
      readonly uid: number;
      /** The value field's placeholder. */
      readonly typeValue: string;
    };

/** The component's contract: props, model, messages and events. */
const optionSchema = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  tone: Schema.String,
});
const fieldSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  icon: Schema.String,
  type: Schema.String,
  options: Schema.Array(optionSchema),
  operatorLabels: Schema.Record(Schema.String, Schema.String),
  defaultOperator: Schema.String,
});
const plainRule = Schema.Struct({
  field: Schema.String,
  operator: Schema.String,
  values: Schema.Array(Schema.String),
});
const ruleSchema = Schema.Struct({
  uid: Schema.Number,
  field: Schema.String,
  operator: Schema.String,
  values: Schema.Array(Schema.String),
});

export const filterBuilderMessage = UiSchema.TaggedEnum({
  /** A chip's button or the add button: open its picker, or close it when it is open. */
  Toggled: { kind: Schema.String, uid: Schema.Number },
  Dismissed: {},
  Searched: { value: Schema.String },
  SetOperator: { uid: Schema.Number, operator: Schema.String },
  PickedValue: { uid: Schema.Number, value: Schema.String },
  TypedValue: { uid: Schema.Number, text: Schema.String },
  Added: { field: Schema.String },
  Removed: { uid: Schema.Number },
  Duplicated: { uid: Schema.Number },
  Negated: { uid: Schema.Number },
  Cleared: {},
});

export const filterBuilderEvents = UiSchema.TaggedEnum({
  Changed: { rules: Schema.Array(plainRule) },
});

export const filterBuilderSpec = {
  name: 'DesignSystemFilterBuilder',
  props: Schema.Struct({
    fields: Schema.Array(fieldSchema),
    defaultRules: Schema.Array(plainRule),
    label: Schema.String,
    clearLabel: Schema.String,
    labels: Schema.Struct({
      addFilter: Schema.String,
      addMenu: Schema.String,
      searchFields: Schema.String,
      noFields: Schema.String,
      searchValues: Schema.String,
      noValues: Schema.String,
      typeValue: Schema.String,
      enterText: Schema.String,
      selectValue: Schema.String,
      duplicate: Schema.String,
      negate: Schema.String,
      remove: Schema.String,
      fieldOptions: Schema.String,
      fieldOperator: Schema.String,
      count: Schema.String,
      countOne: Schema.String,
      selected: Schema.String,
    }),
    className: Schema.String,
  }),
  model: Schema.Struct({
    rules: Schema.Array(ruleSchema),
    nextUid: Schema.Number,
    /** Which picker is open: `op`, `val`, `add` or `menu`, for the chip `openUid`. */
    openKind: Schema.String,
    openUid: Schema.Number,
    /** The search text of the open picker. */
    query: Schema.String,
    /** What the last change did, for a screen reader. */
    status: Schema.String,
  }),
  message: filterBuilderMessage,
  events: filterBuilderEvents,
} as const;

export type FilterBuilderMessage = typeof filterBuilderMessage.Type;

/** Demo fields: a status and a priority to choose from, and a title to type. */
export const sampleFilterFields: ReadonlyArray<FilterField> = [
  {
    id: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'backlog', label: 'Backlog', tone: 'neutral' },
      { value: 'in-progress', label: 'In progress', tone: 'warning' },
      { value: 'in-review', label: 'In review', tone: 'info' },
      { value: 'done', label: 'Done', tone: 'success' },
      { value: 'cancelled', label: 'Cancelled', tone: 'danger' },
    ],
  },
  {
    id: 'priority',
    label: 'Priority',
    type: 'select',
    operatorLabels: { any_of: 'has any of', none_of: 'has none of' },
    options: [
      { value: 'urgent', label: 'Urgent', tone: 'danger' },
      { value: 'high', label: 'High', tone: 'warning' },
      { value: 'medium', label: 'Medium', tone: 'info' },
      { value: 'low', label: 'Low', tone: 'neutral' },
    ],
  },
  { id: 'title', label: 'Title', type: 'text' },
];
