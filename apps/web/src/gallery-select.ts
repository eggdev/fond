import { select } from '@repo/design-system/ui/web/select';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { selectGallery as layout } from '@/src/gallery-select-layout';

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'blueberry', label: 'Blueberry' },
  { value: 'grapes', label: 'Grapes', disabled: true },
  { value: 'pineapple', label: 'Pineapple' },
];
const vegetables = [
  { value: 'carrot', label: 'Carrot' },
  { value: 'cabbage', label: 'Cabbage' },
  { value: 'celery', label: 'Celery' },
];
const priorities = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];
/** The plans of the whole select: a hint on each, one unavailable. */
const plans = [
  { value: 'starter', label: 'Starter', hint: 'Free' },
  { value: 'team', label: 'Team', hint: '$12 a seat' },
  { value: 'business', label: 'Business', hint: 'Talk to sales', disabled: true },
];
const sizes = [
  { value: 'sm', label: 'Small' },
  { value: 'md', label: 'Medium' },
  { value: 'lg', label: 'Large' },
  { value: 'xl', label: 'Extra large' },
];
const Message = UiSchema.TaggedEnum({ ChangedSize: { value: Schema.String } });
const Demo = Html.component({
  name: 'SelectGallery',
  model: Schema.Struct({ size: Schema.String }),
  message: Message,
}).make({
  init: () => ({ size: 'md' }),
  update: { ChangedSize: ($, { value }) => $.evolve({ size: value }) },
  view: (h, model) =>
    h.div.class(stylex.props(layout.fixture).className).children(
      h.div.class(stylex.props(layout.row).className).children(
        select(h, {
          key: 'fruit',
          items: [...fruits, ...vegetables],
          placeholder: 'Select a fruit',
          view: (s) => [
            s.trigger(
              { className: stylex.props(layout.fruit).className, attrs: { 'aria-label': 'Fruit' } },
              s.value(),
            ),
            s.content(
              {},
              s.group(
                'fruits',
                s.label('fruits', {}, 'Fruits'),
                ...fruits.map((f) => s.item({ value: f.value })),
              ),
              s.separator(),
              s.group(
                'vegetables',
                s.label('vegetables', {}, 'Vegetables'),
                ...vegetables.map((f) => s.item({ value: f.value })),
              ),
            ),
          ],
        }),
        select(h, {
          key: 'priority',
          defaultValue: 'medium',
          items: priorities,
          placeholder: 'Priority',
          view: (s) => [
            s.trigger(
              {
                size: 'sm',
                className: stylex.props(layout.priority).className,
                attrs: { 'aria-label': 'Priority' },
              },
              s.value(),
            ),
            s.content({}, ...priorities.map((p) => s.item({ value: p.value }))),
          ],
        }),
        select(h, {
          key: 'locked',
          disabled: true,
          items: [{ value: 'never', label: 'Never' }],
          placeholder: 'Disabled',
          view: (s) => [
            s.trigger(
              {
                className: stylex.props(layout.locked).className,
                attrs: { 'aria-label': 'Locked' },
              },
              s.value(),
            ),
            s.content({}, s.item({ value: 'never' })),
          ],
        }),
      ),
      h.div.class(stylex.props(layout.summaryRow).className).children(
        select(h, {
          key: 'size',
          value: model.size,
          onValueChange: (value) => Message.ChangedSize({ value }),
          items: sizes,
          placeholder: 'Size',
          view: (s) => [
            s.trigger(
              { className: stylex.props(layout.fruit).className, attrs: { 'aria-label': 'Size' } },
              s.value(),
            ),
            s.content(
              { className: 'rounded-surface' },
              ...sizes.map((z) => s.item({ value: z.value, className: 'rounded-control' })),
            ),
          ],
        }),
        h.p.class(stylex.props(layout.caption).className).children(`Size: ${model.size}`),
      ),
      h.div.class(stylex.props(layout.summaryRow).className).children(
        select(h, { key: 'plan', label: 'Plan', defaultValue: 'team', options: plans }),
        select(h, {
          key: 'workspace',
          label: 'Workspace',
          options: [],
          emptyLabel: 'No workspaces yet',
        }),
      ),
    ),
});

export function gallerySelect<M>(h: Html.H<M>) {
  return { select: () => Demo(h, { key: 'gallery-select' }) };
}
