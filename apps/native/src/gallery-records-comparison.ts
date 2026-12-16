import * as Native from '@effect/ui-native/Native';
import { comparisonTable } from '@repo/design-system/ui/native/comparison-table';
import { recordsTable } from '@repo/design-system/ui/native/records-table';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { galleryStates } from '@/src/gallery-states';

/** Gallery sample: companies a sales team tracks. */
const sampleRecords = [
  {
    id: 'aurora',
    name: 'Aurora Scoops, Reykjavik',
    tags: ['Gelato', 'Seasonal'],
    last: '9 days ago',
    strength: 'strong',
    website: 'aurora-scoops.example.com',
  },
  {
    id: 'kumo',
    name: 'Kumo Creamery, Tokyo',
    tags: ['B2C', 'Cafe', 'Vegan'],
    last: '3 weeks ago',
    strength: 'strong',
  },
  {
    id: 'sol',
    name: 'Sol y Nieve, Buenos Aires',
    tags: ['Gelato', 'Local'],
    last: '2 months ago',
    strength: 'weak',
  },
  {
    id: 'maple',
    name: 'Maple Orbit, Montreal',
    tags: ['B2B', 'Wholesale'],
    last: '15 days ago',
    strength: 'weak',
  },
] as const;

const Filter = Schema.Literals(['all', 'strong', 'weak', 'veryweak', 'none']);
const RecordsMessage = UiSchema.TaggedEnum({
  Searched: { value: Schema.String },
  Filtered: { value: Filter },
  Toggled: { id: Schema.String, on: Schema.Boolean },
});

/** The caller side of the records grid: it owns the search, the filter and the selection. */
const RecordsDemo = Native.component({
  name: 'NativeGalleryRecordsTable',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    search: Schema.String,
    filter: Filter,
    selected: Schema.Array(Schema.String),
  }),
  message: RecordsMessage,
}).make({
  init: () => ({ search: '', filter: 'all' as const, selected: ['kumo'] }),
  update: {
    Searched: ($, { value }) => $.evolve({ search: value }),
    Filtered: ($, { value }) => $.evolve({ filter: value }),
    Toggled: ($, { id, on }) =>
      $.evolve({
        selected: on ? [...$.model.selected, id] : $.model.selected.filter((x) => x !== id),
      }),
  },
  view: (h, model) =>
    recordsTable(h, {
      label: 'Companies',
      noun: { one: 'company', many: 'companies' },
      records: sampleRecords,
      search: model.search,
      filter: model.filter,
      selected: model.selected,
      onSearch: (value) => RecordsMessage.Searched({ value }),
      onFilter: (value) => RecordsMessage.Filtered({ value }),
      onSelect: (id, on) => RecordsMessage.Toggled({ id, on }),
    }),
});

export const galleryRecordsComparison = <M>(h: ThemedH<M>) => ({
  'records-table': () =>
    galleryStates(h, RecordsDemo(h, { key: 'gallery-records-table' }), [
      {
        label: 'Loading',
        view: recordsTable(h, {
          label: 'Companies',
          noun: { one: 'company', many: 'companies' },
          records: [],
          status: 'loading',
        }),
      },
      {
        label: 'Error',
        view: recordsTable(h, {
          label: 'Companies',
          noun: { one: 'company', many: 'companies' },
          records: [],
          status: 'error',
          labels: { error: 'Could not load companies. Check your connection.' },
        }),
      },
    ]),
  'comparison-table': () =>
    comparisonTable(h, {
      label: 'Plan features',
      tiers: ['Personal', 'Enterprise'],
      features: [
        { label: 'Unlimited projects', values: [true, true] },
        { label: 'All components', values: [true, true] },
        { label: 'Team-wide usage', values: [false, true] },
        { label: 'Priority support', values: [false, true] },
      ],
    }),
});
