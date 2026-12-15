import * as Native from '@effect/ui-native/Native';
import { multiSelect } from '@repo/design-system/ui/native/multi-select';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const options = [
  { value: 'vanilla', label: 'Vanilla' },
  { value: 'chocolate', label: 'Chocolate' },
  { value: 'strawberry', label: 'Strawberry' },
  { value: 'pistachio', label: 'Pistachio' },
];
const Message = UiSchema.TaggedEnum({
  Changed: { field: Schema.String, value: Schema.Array(Schema.String) },
});
const Demo = Native.component({
  name: 'GalleryMultiSelect',
  model: Schema.Struct({ flavors: Schema.Array(Schema.String), many: Schema.Array(Schema.String) }),
  message: Message,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ flavors: ['vanilla'], many: [] }),
  update: { Changed: ($, { field, value }) => $.evolve({ [field]: value }) },
  view: (h, m) =>
    h.view.style({ gap: 16, maxWidth: 360 }).children(
      multiSelect(h, {
        key: 'flavors',
        options,
        value: m.flavors,
        onChange: (value) => Message.Changed({ field: 'flavors', value }),
      }),
      h.text
        .style({ color: h.reads.theme.fgMuted, fontSize: 14, lineHeight: 20 })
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
export function galleryMultiSelect<M>(h: ThemedH<M>) {
  return { 'multi-select': () => Demo(h, { key: 'multi-select' }) };
}
