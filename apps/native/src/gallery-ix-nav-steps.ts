import * as Native from '@effect/ui-native/Native';
import { ixPagination } from '@repo/design-system/ui/native/ix-pagination';
import { ixSegmentedControl } from '@repo/design-system/ui/native/ix-segmented-control';
import { ixWizardSteps } from '@repo/design-system/ui/native/ix-wizard-steps';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { copy } from '@/src/gallery-copy';

const ranges = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const;

const layouts = [
  { value: 'list', label: 'List' },
  { value: 'grid', label: 'Grid' },
  { value: 'board', label: 'Board', disabled: true },
  { value: 'map', label: 'Map' },
] as const;

const SegmentedMessage = UiSchema.TaggedEnum({
  ChangedLayout: { value: Schema.String },
});

const SegmentedDemo = Native.component({
  name: 'IxSegmentedControlGalleryDemo',
  model: Schema.Struct({ layout: Schema.String }),
  message: SegmentedMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ layout: 'list' }),
  update: {
    ChangedLayout: ($, { value }) => $.evolve({ layout: value }),
  },
  view: (h, model) =>
    h.view.style({ flexDirection: 'column', gap: 24 }).children(
      ixSegmentedControl(h, {
        key: 'range',
        label: 'Range',
        options: ranges,
        defaultValue: 'week',
      }),
      ixSegmentedControl(h, {
        key: 'layout',
        label: 'Layout',
        options: layouts,
        value: model.layout,
        onValueChange: (value) => SegmentedMessage.ChangedLayout({ value }),
      }),
      h.text
        .style({ color: h.reads.theme.fgMuted, fontSize: 13 })
        .children(`Layout: ${model.layout}`),
    ),
});

const PaginationDemo = Native.component({
  name: 'IxPaginationGalleryDemo',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.style({ flexDirection: 'column', gap: 24 }).children(
      ixPagination(h, { key: 'many', label: 'Results pages', count: 20, defaultPage: 1 }),
      ixPagination(h, { key: 'few', label: 'Compact pages', count: 5, defaultPage: 3 }),
      ixPagination(h, {
        key: 'wide',
        label: 'Wide pages',
        count: 120,
        defaultPage: 60,
        siblings: 2,
      }),
    ),
});

const WizardMessage = UiSchema.TaggedEnum({
  Finished: {},
  Stepped: {},
});

const WizardDemo = Native.component({
  name: 'IxWizardStepsGalleryDemo',
  model: Schema.Struct({ complete: Schema.Boolean }),
  message: WizardMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ complete: false }),
  update: {
    Finished: ($) => $.evolve({ complete: true }),
    Stepped: ($) => ($.model.complete ? $.evolve({ complete: false }) : $.model),
  },
  view: (h, model) =>
    h.view.style({ width: '100%' }).children(
      ixWizardSteps(h, {
        key: 'main',
        complete: model.complete,
        onComplete: () => WizardMessage.Finished(),
        onIndexChange: () => WizardMessage.Stepped(),
        steps: [
          {
            id: 'account',
            label: 'Account',
            content: copy(h, 'Create your account with a work email.'),
          },
          {
            id: 'profile',
            label: 'Profile',
            content: copy(h, 'Add your name and a photo.'),
          },
          {
            id: 'team',
            label: 'Team',
            content: copy(h, 'Invite the people you work with.'),
          },
          {
            id: 'launch',
            label: 'Launch',
            content: copy(h, 'Review everything and finish.'),
          },
        ],
      }),
    ),
});

export function galleryIxNavSteps<M>(h: ThemedH<M>) {
  return {
    'ix-segmented-control': () => SegmentedDemo(h, { key: 'gallery-ix-segmented-control' }),
    'ix-pagination': () => PaginationDemo(h, { key: 'gallery-ix-pagination' }),
    'ix-wizard-steps': () => WizardDemo(h, { key: 'gallery-ix-wizard-steps' }),
  };
}
