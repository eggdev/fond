import { nativeSelect } from '@repo/design-system/ui/web/native-select';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { selectGallery as layout } from '@/src/gallery-select-layout';

const Message = UiSchema.TaggedEnum({ Picked: { fruit: Schema.String } });
const Demo = Html.component({
  name: 'NativeSelectGallery',
  model: Schema.Struct({ fruit: Schema.String }),
  message: Message,
}).make({
  init: () => ({ fruit: 'banana' }),
  update: { Picked: ($, { fruit }) => $.evolve({ fruit }) },
  view: (h, model) =>
    h.div.class(stylex.props(layout.compact).className).children(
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
      h.p.class(stylex.props(layout.caption).className).children(`Selected: ${model.fruit}`),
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

export function galleryNativeSelect<M>(h: Html.H<M>) {
  return { 'native-select': () => Demo(h, { key: 'gallery-native-select' }) };
}
