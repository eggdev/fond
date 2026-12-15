import * as Native from '@effect/ui-native/Native';
import { nativeSelect } from '@repo/design-system/ui/native/native-select';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({ Picked: { fruit: Schema.String } });
const Demo = Native.component({
  name: 'NativeSelectGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ fruit: Schema.String }),
  message: Message,
}).make({
  init: () => ({ fruit: 'banana' }),
  update: { Picked: ($, { fruit }) => $.evolve({ fruit }) },
  view: (h, model) =>
    h.view.style({ width: 360, gap: 16 }).children(
      nativeSelect(h, {
        key: 'fruit',
        attrs: { 'aria-label': 'Fruit' },
        value: model.fruit,
        onChange: (fruit) => Message.Picked({ fruit }),
        children: [
          { value: 'apple', label: 'Apple' },
          { value: 'banana', label: 'Banana' },
          { value: 'cherry', label: 'Cherry' },
        ],
      }),
      h.text.style({ fontSize: 14 }).children(`Selected: ${model.fruit}`),
      nativeSelect(h, {
        key: 'error',
        attrs: { 'aria-label': 'Error' },
        error: true,
        children: [
          { value: 'a', label: 'With error' },
          { value: 'b', label: 'Other' },
        ],
      }),
      nativeSelect(h, {
        key: 'disabled',
        attrs: { 'aria-label': 'Disabled' },
        disabled: true,
        children: [{ value: 'a', label: 'Disabled' }],
      }),
    ),
});

export function galleryNativeSelect<M>(h: ThemedH<M>) {
  return { 'native-select': () => Demo(h, { key: 'gallery-native-select' }) };
}
