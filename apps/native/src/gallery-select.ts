import * as Native from '@effect/ui-native/Native';
import { select } from '@repo/design-system/ui/native/select';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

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
const sizes = [
  { value: 'sm', label: 'Small' },
  { value: 'md', label: 'Medium' },
  { value: 'lg', label: 'Large' },
  { value: 'xl', label: 'Extra large' },
];
const Message = UiSchema.TaggedEnum({ ChangedSize: { value: Schema.String } });
const Demo = Native.component({
  name: 'SelectGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ size: Schema.String }),
  message: Message,
}).make({
  init: () => ({ size: 'md' }),
  update: { ChangedSize: ($, { value }) => $.evolve({ size: value }) },
  view: (h, model) =>
    h.view.style({ height: 420, gap: 32 }).children(
      h.view.style({ flexDirection: 'row', alignItems: 'flex-start', gap: 32 }).children(
        select(h, {
          key: 'fruit',
          items: [...fruits, ...vegetables],
          placeholder: 'Select a fruit',
          view: (s) => [
            s.trigger({ attrs: { 'aria-label': 'Fruit' } }, s.value()),
            s.content(
              {},
              s.group(
                'fruits',
                s.label('fruits', {}, h.text.children('Fruits')),
                ...fruits.map((f) => s.item({ value: f.value })),
              ),
              s.separator(),
              s.group(
                'vegetables',
                s.label('vegetables', {}, h.text.children('Vegetables')),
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
            s.trigger({ attrs: { 'aria-label': 'Priority' } }, s.value()),
            s.content({}, ...priorities.map((p) => s.item({ value: p.value }))),
          ],
        }),
        select(h, {
          key: 'locked',
          disabled: true,
          items: [{ value: 'never', label: 'Never' }],
          placeholder: 'Disabled',
          view: (s) => [
            s.trigger({ attrs: { 'aria-label': 'Locked' } }, s.value()),
            s.content({}, s.item({ value: 'never' })),
          ],
        }),
      ),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 16 }).children(
        select(h, {
          key: 'size',
          value: model.size,
          onValueChange: (value) => Message.ChangedSize({ value }),
          items: sizes,
          placeholder: 'Size',
          view: (s) => [
            s.trigger({ attrs: { 'aria-label': 'Size' } }, s.value()),
            s.content({}, ...sizes.map((z) => s.item({ value: z.value }))),
          ],
        }),
        h.text.children(`Size: ${model.size}`),
      ),
      select(h, {
        key: 'plan',
        label: 'Plan',
        defaultValue: 'team',
        options: [
          { value: 'starter', label: 'Starter', hint: 'Free' },
          { value: 'team', label: 'Team', hint: '$12 a seat' },
          { value: 'business', label: 'Business', hint: 'Talk to sales', disabled: true },
        ],
      }),
      select(h, {
        key: 'workspace',
        label: 'Workspace',
        options: [],
        emptyLabel: 'No workspaces yet',
      }),
    ),
});

export function gallerySelect<M>(h: ThemedH<M>) {
  return { select: () => Demo(h, { key: 'gallery-select' }) };
}
