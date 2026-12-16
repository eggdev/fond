import { selectInput as s } from '@repo/design-system/ui/styles/select-input';
import { multiSelect } from '@repo/design-system/ui/web/multi-select';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const options = [
  { value: 'vanilla', label: 'Vanilla' },
  { value: 'chocolate', label: 'Chocolate' },
  { value: 'strawberry', label: 'Strawberry' },
  { value: 'pistachio', label: 'Pistachio' },
];
const Message = UiSchema.TaggedEnum({
  Changed: { field: Schema.String, value: Schema.Array(Schema.String) },
});
const Demo = Html.component({
  name: 'GalleryMultiSelect',
  model: Schema.Struct({ flavors: Schema.Array(Schema.String), many: Schema.Array(Schema.String) }),
  message: Message,
}).make({
  init: () => ({ flavors: ['vanilla'], many: [] }),
  update: { Changed: ($, { field, value }) => $.evolve({ [field]: value }) },
  view: (h, m) =>
    h.div.class(stylex.props(s.col, s.compact).className).children(
      multiSelect(h, {
        key: 'flavors',
        options,
        value: m.flavors,
        onChange: (value) => Message.Changed({ field: 'flavors', value }),
      }),
      h.p
        .class(stylex.props(s.muted).className)
        .style({ fontSize: '14px', lineHeight: '20px' })
        .children(`Selected: ${m.flavors.join(', ') || 'none'}`),
      multiSelect(h, {
        key: 'many',
        options,
        value: m.many,
        placeholder: 'Pick flavors',
        onChange: (value) => Message.Changed({ field: 'many', value }),
      }),
      multiSelect(h, { key: 'locked', options, value: ['chocolate'], disabled: true }),
    ),
});
export function galleryMultiSelect<M>(h: Html.H<M>) {
  return { 'multi-select': () => Demo(h, { key: 'multi-select' }) };
}
