import { color, font, leading, space, text } from '@repo/design-system/ui/tokens.stylex';
import { ixPagination } from '@repo/design-system/ui/web/ix-pagination';
import { ixSegmentedControl } from '@repo/design-system/ui/web/ix-segmented-control';
import { ixWizardSteps } from '@repo/design-system/ui/web/ix-wizard-steps';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[6],
  },
  caption: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
  },
  wizardWrap: {
    width: '100%',
    maxWidth: 'var(--container-md)',
  },
});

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

const SegmentedDemo = Html.component({
  name: 'IxSegmentedControlGalleryDemo',
  model: Schema.Struct({ layout: Schema.String }),
  message: SegmentedMessage,
}).make({
  init: () => ({ layout: 'list' }),
  update: {
    ChangedLayout: ($, { value }) => $.evolve({ layout: value }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.column).className).children(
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
      h.p.class(stylex.props(layout.caption).className).children(`Layout: ${model.layout}`),
    ),
});

const PaginationDemo = Html.component({
  name: 'IxPaginationGalleryDemo',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.class(stylex.props(layout.column).className).children(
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

const WizardDemo = Html.component({
  name: 'IxWizardStepsGalleryDemo',
  model: Schema.Struct({ complete: Schema.Boolean }),
  message: WizardMessage,
}).make({
  init: () => ({ complete: false }),
  update: {
    Finished: ($) => $.evolve({ complete: true }),
    Stepped: ($) => ($.model.complete ? $.evolve({ complete: false }) : $.model),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.wizardWrap).className).children(
      ixWizardSteps(h, {
        key: 'main',
        complete: model.complete,
        onComplete: () => WizardMessage.Finished(),
        onIndexChange: () => WizardMessage.Stepped(),
        steps: [
          {
            id: 'account',
            label: 'Account',
            content: h.p.children('Create your account with a work email.'),
          },
          {
            id: 'profile',
            label: 'Profile',
            content: h.p.children('Add your name and a photo.'),
          },
          {
            id: 'team',
            label: 'Team',
            content: h.p.children('Invite the people you work with.'),
          },
          {
            id: 'launch',
            label: 'Launch',
            content: h.p.children('Review everything and finish.'),
          },
        ],
      }),
    ),
});

export function galleryIxNavSteps<M>(h: Html.H<M>) {
  return {
    'ix-segmented-control': () => SegmentedDemo(h, { key: 'gallery-ix-segmented-control' }),
    'ix-pagination': () => PaginationDemo(h, { key: 'gallery-ix-pagination' }),
    'ix-wizard-steps': () => WizardDemo(h, { key: 'gallery-ix-wizard-steps' }),
  };
}
